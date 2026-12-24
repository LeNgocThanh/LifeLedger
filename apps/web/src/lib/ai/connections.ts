import "server-only";

import { asc, eq } from "drizzle-orm";
import { z } from "zod";

import { getDatabase } from "@/db/client";
import { aiConnections, type AiConnection } from "@/db/schema";

import { AiCallError, listModels, testVisionConnection, type ResolvedConnection } from "./clients";
import { decryptSecret, encryptSecret, hasEncryptionKey } from "./crypto";
import { AiUrlError, inspectBaseUrl } from "./network";
import { AI_PROVIDERS, isAiProvider, type AiConnectionView, type AiNetworkScope, type AiProvider } from "./providers";

/** Lỗi nhập liệu kèm tên ô bị sai, để trang admin hiện ngay dưới ô đó. */
export class AiInputError extends Error {
  constructor(message: string, public fields: Record<string, string[]> = {}) { super(message); }
}

const fieldError = (field: string, message: string) => new AiInputError(message, { [field]: [message] });

export function toConnectionView(row: AiConnection): AiConnectionView {
  return {
    id: row.id,
    name: row.name,
    provider: isAiProvider(row.provider) ? row.provider : "OPENAI_COMPATIBLE",
    baseUrl: AI_PROVIDERS[row.provider as AiProvider]?.fixedUrl ? null : row.baseUrl,
    model: row.model,
    enabled: row.enabled,
    networkScope: row.networkScope === "INTERNAL" ? "INTERNAL" : "PUBLIC",
    key: {
      saved: Boolean(row.encryptedApiKey),
      readable: row.encryptedApiKey ? hasEncryptionKey() && decryptSecret(row.encryptedApiKey) !== null : true,
      updatedAt: row.apiKeyUpdatedAt?.toISOString() ?? null,
    },
    lastTest: row.lastTestAt && row.lastTestOk !== null ? { ok: row.lastTestOk, message: row.lastTestMessage ?? "", at: row.lastTestAt.toISOString() } : null,
  };
}

export async function listConnections() {
  return getDatabase().select().from(aiConnections).orderBy(asc(aiConnections.createdAt));
}

export async function getConnection(id: string) {
  const [row] = await getDatabase().select().from(aiConnections).where(eq(aiConnections.id, id)).limit(1);
  return row ?? null;
}

const connectionInputSchema = z.object({
  name: z.string().trim().min(1, "Hãy đặt tên gợi nhớ.").max(100),
  provider: z.string().refine(isAiProvider, "Loại AI không hợp lệ."),
  baseUrl: z.string().trim().max(500).default(""),
  model: z.string().trim().min(1, "Hãy nhập hoặc chọn model.").max(200),
  apiKey: z.string().trim().max(1000).default(""),
  removeKey: z.boolean().default(false),
  enabled: z.boolean().default(true),
});

function parseInput(body: unknown) {
  const parsed = connectionInputSchema.safeParse(body);
  if (!parsed.success) {
    const fields = parsed.error.flatten().fieldErrors as Record<string, string[]>;
    throw new AiInputError(Object.values(fields)[0]?.[0] ?? "Thông tin kết nối chưa hợp lệ.", fields);
  }
  return { ...parsed.data, provider: parsed.data.provider as AiProvider };
}

async function resolveUrl(provider: AiProvider, baseUrl: string): Promise<{ baseUrl: string | null; scope: AiNetworkScope }> {
  if (AI_PROVIDERS[provider].fixedUrl) return { baseUrl: null, scope: "PUBLIC" };
  if (!baseUrl) throw fieldError("baseUrl", "Hãy nhập địa chỉ máy chủ AI.");
  try { return await inspectBaseUrl(baseUrl); } catch (error) {
    throw fieldError("baseUrl", error instanceof AiUrlError ? error.message : "Địa chỉ chưa hợp lệ.");
  }
}

function encryptOrFail(apiKey: string) {
  if (!hasEncryptionKey()) throw fieldError("apiKey", "Máy chủ chưa có AI_ENCRYPTION_KEY nên chưa lưu được khóa. Thêm biến này vào .env rồi khởi động lại.");
  return encryptSecret(apiKey);
}

export async function createConnection(body: unknown, userId: string) {
  const input = parseInput(body);
  const meta = AI_PROVIDERS[input.provider];
  const { baseUrl, scope } = await resolveUrl(input.provider, input.baseUrl);
  if (meta.keyRequired && !input.apiKey) throw fieldError("apiKey", "Loại AI này cần khóa API.");
  const [row] = await getDatabase().insert(aiConnections).values({
    name: input.name,
    provider: input.provider,
    baseUrl,
    model: input.model,
    encryptedApiKey: input.apiKey ? encryptOrFail(input.apiKey) : null,
    apiKeyUpdatedAt: input.apiKey ? new Date() : null,
    enabled: input.enabled,
    networkScope: scope,
    createdByUserId: userId,
  }).returning();
  return row;
}

export async function updateConnection(id: string, body: unknown) {
  const existing = await getConnection(id);
  if (!existing) return null;
  const input = parseInput({ ...(body as object), provider: existing.provider });
  const meta = AI_PROVIDERS[input.provider];
  const { baseUrl, scope } = await resolveUrl(input.provider, input.baseUrl);
  let encryptedApiKey = existing.encryptedApiKey;
  let apiKeyUpdatedAt = existing.apiKeyUpdatedAt;
  if (input.apiKey) {
    encryptedApiKey = encryptOrFail(input.apiKey);
    apiKeyUpdatedAt = new Date();
  } else if (input.removeKey && !meta.keyRequired) {
    encryptedApiKey = null;
    apiKeyUpdatedAt = null;
  }
  if (meta.keyRequired && !encryptedApiKey) throw fieldError("apiKey", "Loại AI này cần khóa API.");
  const changed = input.apiKey || encryptedApiKey !== existing.encryptedApiKey || baseUrl !== existing.baseUrl || input.model !== existing.model;
  const [row] = await getDatabase().update(aiConnections).set({
    name: input.name,
    baseUrl,
    model: input.model,
    encryptedApiKey,
    apiKeyUpdatedAt,
    enabled: input.enabled,
    networkScope: scope,
    ...(changed ? { lastTestOk: null, lastTestMessage: null, lastTestAt: null } : {}),
    updatedAt: new Date(),
  }).where(eq(aiConnections.id, id)).returning();
  return row;
}

export async function deleteConnection(id: string) {
  const rows = await getDatabase().delete(aiConnections).where(eq(aiConnections.id, id)).returning({ id: aiConnections.id });
  return rows.length > 0;
}

/** Giải mã khóa ngay trước khi gọi AI. Khóa không bao giờ rời khỏi máy chủ. */
export function resolveConnection(row: Pick<AiConnection, "provider" | "baseUrl" | "model" | "encryptedApiKey">): ResolvedConnection {
  if (!isAiProvider(row.provider)) throw new AiCallError("Loại AI không còn được hỗ trợ.");
  let apiKey: string | null = null;
  if (row.encryptedApiKey) {
    apiKey = hasEncryptionKey() ? decryptSecret(row.encryptedApiKey) : null;
    if (apiKey === null) throw new AiCallError("Không giải mã được khóa đã lưu. Hãy nhập lại khóa API cho kết nối này.");
  }
  return { provider: row.provider, baseUrl: row.baseUrl, model: row.model, apiKey };
}

const inspectSchema = z.object({
  connectionId: z.string().uuid().nullable().optional(),
  provider: z.string().refine(isAiProvider),
  baseUrl: z.string().max(500).default(""),
  apiKey: z.string().max(1000).default(""),
  models: z.boolean().default(false),
});

/** Kiểm tra địa chỉ và (nếu cần) tải danh sách model trước khi lưu kết nối. */
export async function inspectConnection(body: unknown): Promise<{ networkScope: AiNetworkScope | null; models?: string[] }> {
  const parsed = inspectSchema.safeParse(body);
  if (!parsed.success) throw new AiInputError("Thông tin chưa hợp lệ.");
  const provider = parsed.data.provider as AiProvider;
  const fixed = AI_PROVIDERS[provider].fixedUrl;
  let networkScope: AiNetworkScope | null = fixed ? "PUBLIC" : null;
  let baseUrl: string | null = null;
  if (!fixed) {
    const resolved = await resolveUrl(provider, parsed.data.baseUrl.trim());
    networkScope = resolved.scope;
    baseUrl = resolved.baseUrl;
  }
  if (!parsed.data.models) return { networkScope };

  let apiKey = parsed.data.apiKey.trim() || null;
  if (!apiKey && parsed.data.connectionId) {
    const saved = await getConnection(parsed.data.connectionId);
    if (saved?.provider === provider && saved.encryptedApiKey) apiKey = resolveConnection(saved).apiKey;
  }
  if (!apiKey && AI_PROVIDERS[provider].keyRequired) throw fieldError("apiKey", "Nhập khóa API trước rồi mới tải được danh sách model.");
  try {
    return { networkScope, models: await listModels({ provider, baseUrl, model: "", apiKey }) };
  } catch (error) {
    throw new AiInputError(error instanceof AiCallError || error instanceof AiUrlError ? error.message : "Không tải được danh sách model.", {
      [fixed ? "model" : "baseUrl"]: [error instanceof Error ? error.message : "Không tải được danh sách model."],
    });
  }
}

export async function testConnection(id: string) {
  const row = await getConnection(id);
  if (!row) return null;
  let outcome: { ok: boolean; message: string };
  try {
    outcome = await testVisionConnection(resolveConnection(row));
  } catch (error) {
    outcome = { ok: false, message: error instanceof AiCallError || error instanceof AiUrlError ? error.message : "Lỗi không xác định khi kiểm tra." };
    if (!(error instanceof AiCallError || error instanceof AiUrlError)) console.error("Kiểm tra kết nối AI lỗi.", error);
  }
  const [updated] = await getDatabase().update(aiConnections).set({
    lastTestOk: outcome.ok, lastTestMessage: outcome.message.slice(0, 1000), lastTestAt: new Date(),
  }).where(eq(aiConnections.id, id)).returning();
  return updated;
}
