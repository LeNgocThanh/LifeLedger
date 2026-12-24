import "server-only";

import { EXPENSE_CATEGORIES } from "@qlts/domain";
import { and, count, desc, eq, gte, sql } from "drizzle-orm";
import { z } from "zod";

import { getDatabase } from "@/db/client";
import { aiConnections, aiTasks, aiUsageLogs, users, type AiConnection } from "@/db/schema";
import { startOfDayInZone, toDateInputValue } from "@/lib/space-time";

import { AiCallError, runVisionJson, type VisionImage } from "./clients";
import { AiInputError, resolveConnection } from "./connections";
import { AiUrlError } from "./network";
import { AI_TASKS, type AiTaskKey, type AiTaskView, type AiUsageView } from "./providers";
import { buildReceiptInstructions, buildReceiptSchema, normalizeReceiptResult, type ReceiptScanResult } from "./receipt-policy";

const DEFAULT_DAILY_LIMIT = 20;

export async function getTask(key: AiTaskKey): Promise<AiTaskView> {
  const [row] = await getDatabase().select().from(aiTasks).where(eq(aiTasks.key, key)).limit(1);
  return {
    key,
    enabled: row?.enabled ?? false,
    primaryConnectionId: row?.primaryConnectionId ?? null,
    fallbackConnectionId: row?.fallbackConnectionId ?? null,
    dailyLimitPerUser: row?.dailyLimitPerUser ?? DEFAULT_DAILY_LIMIT,
    extraInstructions: row?.extraInstructions ?? "",
    updatedAt: row?.updatedAt.toISOString() ?? null,
  };
}

const taskInputSchema = z.object({
  enabled: z.boolean(),
  primaryConnectionId: z.string().uuid().nullable(),
  fallbackConnectionId: z.string().uuid().nullable(),
  dailyLimitPerUser: z.number().int().min(1, "Giới hạn tối thiểu là 1 lượt mỗi ngày.").max(1000, "Giới hạn tối đa là 1000 lượt mỗi ngày."),
  extraInstructions: z.string().trim().max(2000, "Ghi chú tối đa 2000 ký tự.").default(""),
});

export async function updateTask(key: AiTaskKey, body: unknown, userId: string) {
  const parsed = taskInputSchema.safeParse(body);
  if (!parsed.success) {
    const fields = parsed.error.flatten().fieldErrors as Record<string, string[]>;
    throw new AiInputError(Object.values(fields)[0]?.[0] ?? "Thông tin tác vụ chưa hợp lệ.", fields);
  }
  const input = parsed.data;
  const fallbackConnectionId = input.fallbackConnectionId === input.primaryConnectionId ? null : input.fallbackConnectionId;
  for (const id of [input.primaryConnectionId, fallbackConnectionId]) {
    if (id && !(await getDatabase().select({ id: aiConnections.id }).from(aiConnections).where(eq(aiConnections.id, id)).limit(1)).length) {
      throw new AiInputError("Kết nối đã chọn không còn tồn tại. Hãy tải lại trang.");
    }
  }
  if (input.enabled && !input.primaryConnectionId) {
    throw new AiInputError("Hãy chọn kết nối chính trước khi bật tác vụ.", { primaryConnectionId: ["Hãy chọn kết nối chính."] });
  }
  const values = { ...input, fallbackConnectionId, extraInstructions: input.extraInstructions || null, updatedByUserId: userId, updatedAt: new Date() };
  await getDatabase().insert(aiTasks).values({ key, ...values }).onConflictDoUpdate({ target: aiTasks.key, set: values });
  return getTask(key);
}

/** Số lượt đọc thành công của người dùng trong ngày (theo múi giờ không gian). */
export async function countUsageToday(key: AiTaskKey, userId: string, timeZone: string) {
  const since = startOfDayInZone(toDateInputValue(new Date(), timeZone), timeZone);
  const [row] = await getDatabase().select({ value: count() }).from(aiUsageLogs).where(and(
    eq(aiUsageLogs.taskKey, key), eq(aiUsageLogs.userId, userId), eq(aiUsageLogs.ok, true), gte(aiUsageLogs.createdAt, since),
  ));
  return row?.value ?? 0;
}

export async function getTaskStatusForUser(key: AiTaskKey, userId: string, timeZone: string) {
  const task = await getTask(key);
  const primary = task.primaryConnectionId ? await getDatabase().select({ enabled: aiConnections.enabled }).from(aiConnections).where(eq(aiConnections.id, task.primaryConnectionId)).limit(1) : [];
  const fallback = task.fallbackConnectionId ? await getDatabase().select({ enabled: aiConnections.enabled }).from(aiConnections).where(eq(aiConnections.id, task.fallbackConnectionId)).limit(1) : [];
  const available = task.enabled && [...primary, ...fallback].some((connection) => connection.enabled);
  const used = available ? await countUsageToday(key, userId, timeZone) : 0;
  return { enabled: available, dailyLimit: task.dailyLimitPerUser, remainingToday: Math.max(0, task.dailyLimitPerUser - used) };
}

export async function listRecentUsage(key: AiTaskKey, limit = 50): Promise<AiUsageView[]> {
  const rows = await getDatabase()
    .select({ log: aiUsageLogs, userName: users.displayName })
    .from(aiUsageLogs)
    .innerJoin(users, eq(users.id, aiUsageLogs.userId))
    .where(eq(aiUsageLogs.taskKey, key))
    .orderBy(desc(aiUsageLogs.createdAt))
    .limit(limit);
  return rows.map(({ log, userName }) => ({
    id: log.id, createdAt: log.createdAt.toISOString(), userName, connectionName: log.connectionName, model: log.model,
    ok: log.ok, errorMessage: log.errorMessage, durationMs: log.durationMs, inputTokens: log.inputTokens, outputTokens: log.outputTokens,
  }));
}

/** Tổng hợp 7 ngày gần nhất để Administrator theo dõi mức dùng. */
export async function summarizeUsage(key: AiTaskKey) {
  const since = new Date(Date.now() - 7 * 86_400_000);
  const [row] = await getDatabase().select({
    total: count(),
    ok: sql<number>`count(*) filter (where ${aiUsageLogs.ok})`.mapWith(Number),
    inputTokens: sql<number>`coalesce(sum(${aiUsageLogs.inputTokens}), 0)`.mapWith(Number),
    outputTokens: sql<number>`coalesce(sum(${aiUsageLogs.outputTokens}), 0)`.mapWith(Number),
    users: sql<number>`count(distinct ${aiUsageLogs.userId})`.mapWith(Number),
  }).from(aiUsageLogs).where(and(eq(aiUsageLogs.taskKey, key), gte(aiUsageLogs.createdAt, since)));
  return row ?? { total: 0, ok: 0, inputTokens: 0, outputTokens: 0, users: 0 };
}

export class AiTaskError extends Error {
  constructor(message: string, public status: number) { super(message); }
}

async function logUsage(values: typeof aiUsageLogs.$inferInsert) {
  try { await getDatabase().insert(aiUsageLogs).values(values); } catch (error) { console.error("Không ghi được nhật ký AI.", error); }
}

/**
 * Đọc ảnh hóa đơn: thử kết nối chính, lỗi thì sang kết nối dự phòng.
 * Chỉ gửi ảnh và danh sách nhóm chi cho AI, không gửi thông tin người dùng.
 */
export async function scanReceipt(options: { userId: string; spaceId: string; timeZone: string; image: VisionImage }): Promise<{ result: ReceiptScanResult; connectionName: string; remainingToday: number }> {
  const task = await getTask("receipt_scan");
  if (!task.enabled) throw new AiTaskError(`Tính năng ${AI_TASKS.receipt_scan.label.toLowerCase()} đang tắt.`, 503);
  const used = await countUsageToday("receipt_scan", options.userId, options.timeZone);
  if (used >= task.dailyLimitPerUser) throw new AiTaskError(`Bạn đã dùng hết ${task.dailyLimitPerUser} lượt đọc hóa đơn hôm nay. Hãy nhập tay hoặc thử lại vào ngày mai.`, 429);

  const ids = [task.primaryConnectionId, task.fallbackConnectionId].filter((id, index, all): id is string => Boolean(id) && all.indexOf(id) === index);
  const connections: AiConnection[] = [];
  for (const id of ids) {
    const [row] = await getDatabase().select().from(aiConnections).where(eq(aiConnections.id, id)).limit(1);
    if (row?.enabled) connections.push(row);
  }
  if (!connections.length) throw new AiTaskError("Chưa có kết nối AI nào đang bật cho tính năng đọc hóa đơn.", 503);

  const today = toDateInputValue(new Date(), options.timeZone);
  const categories = [...EXPENSE_CATEGORIES];
  let lastError = "";
  for (const connection of connections) {
    const started = Date.now();
    const base = { taskKey: "receipt_scan", userId: options.userId, spaceId: options.spaceId, connectionId: connection.id, connectionName: connection.name, provider: connection.provider, model: connection.model };
    try {
      const response = await runVisionJson(resolveConnection(connection), {
        system: buildReceiptInstructions({ categories, today, extraInstructions: task.extraInstructions }),
        prompt: "Đọc ảnh này và điền khoản chi theo khuôn JSON.",
        image: options.image,
        schema: buildReceiptSchema(categories),
        // Dịch vụ tương thích OpenAI như Groq tính cả số token trả lời tối đa vào hạn mức mỗi phút
        // (gói miễn phí chỉ 6K–8K), nên giữ mức trần vừa đủ cho 40 dòng hàng.
        maxTokens: connection.provider === "OPENAI_COMPATIBLE" ? 3000 : undefined,
      });
      const result = normalizeReceiptResult(response.data, { categories, today });
      await logUsage({ ...base, ok: true, durationMs: Date.now() - started, inputTokens: response.inputTokens, outputTokens: response.outputTokens });
      return { result, connectionName: connection.name, remainingToday: Math.max(0, task.dailyLimitPerUser - used - 1) };
    } catch (error) {
      lastError = error instanceof AiCallError || error instanceof AiUrlError ? error.message : "Lỗi không xác định.";
      if (!(error instanceof AiCallError || error instanceof AiUrlError)) console.error("Đọc hóa đơn bằng AI lỗi.", error);
      await logUsage({ ...base, ok: false, errorMessage: lastError.slice(0, 300), durationMs: Date.now() - started });
    }
  }
  throw new AiTaskError(`Chưa đọc được hóa đơn lúc này: ${lastError} Bạn vẫn có thể nhập tay.`, 502);
}
