import "server-only";

import Anthropic from "@anthropic-ai/sdk";
import { deflateSync } from "node:zlib";

import { extractJsonObject } from "./receipt-policy";
import { AI_PROVIDERS, type AiProvider } from "./providers";
import { inspectBaseUrl } from "./network";

/** Gọi các nhà cung cấp AI. Mỗi loại một hàm nhỏ, cùng một đầu vào và đầu ra. */

export type ResolvedConnection = { provider: AiProvider; baseUrl: string | null; model: string; apiKey: string | null };
export type VisionImage = { base64: string; mimeType: "image/jpeg" | "image/png" | "image/webp" };
export type VisionRequest = { system: string; prompt: string; image: VisionImage; schema: Record<string, unknown>; maxTokens?: number };
export type VisionResult = { data: unknown; inputTokens: number | null; outputTokens: number | null };

export class AiCallError extends Error {}

const LIST_TIMEOUT = 15_000;
const VISION_TIMEOUT = 120_000;

/** Các model Claude nhận tham số fallbacks phía máy chủ khi bị từ chối vì chính sách an toàn. */
const CLAUDE_SERVER_FALLBACK_MODELS = new Set(["claude-fable-5-2", "claude-fable-5-1", "claude-opus-5-5", "claude-opus-5", "claude-sonnet-5-5"]);
const supportsEffort = (model: string) => /^claude-(opus|sonnet|haiku|fable|mythos)-(5|4-[6-9])/.test(model);

async function endpoint(connection: ResolvedConnection) {
  const fixed = AI_PROVIDERS[connection.provider].fixedUrl;
  if (fixed) return fixed;
  if (!connection.baseUrl) throw new AiCallError("Kết nối chưa có địa chỉ.");
  return (await inspectBaseUrl(connection.baseUrl)).baseUrl;
}

function short(text: string, max = 200) {
  const clean = text.replace(/\s+/g, " ").trim();
  return clean.length > max ? `${clean.slice(0, max)}…` : clean;
}

function describeHttpError(status: number, detail: string) {
  const suffix = detail ? ` (${short(detail, 160)})` : "";
  if (status === 401 || status === 403) return `Khóa API không đúng hoặc không có quyền${suffix}.`;
  if (status === 404) return `Không tìm thấy model hoặc địa chỉ API${suffix}.`;
  if (status === 429) return `Nhà cung cấp đang giới hạn tốc độ hoặc đã hết hạn mức${suffix}.`;
  if (status >= 500) return `Máy chủ AI đang lỗi (${status})${suffix}.`;
  return `Yêu cầu bị từ chối (${status})${suffix}.`;
}

async function readJson(response: Response) {
  const text = await response.text();
  let body: unknown = null;
  try { body = text ? JSON.parse(text) : null; } catch { body = null; }
  if (!response.ok) {
    const error = (body as { error?: unknown } | null)?.error;
    const detail = typeof error === "string" ? error : typeof (error as { message?: unknown })?.message === "string" ? (error as { message: string }).message : text;
    throw new AiCallError(describeHttpError(response.status, detail));
  }
  return body as Record<string, unknown>;
}

async function request(url: string, init: RequestInit & { timeout: number }) {
  try {
    return await fetch(url, { ...init, redirect: "error", signal: AbortSignal.timeout(init.timeout), cache: "no-store" });
  } catch (error) {
    if (error instanceof Error && (error.name === "TimeoutError" || error.name === "AbortError")) throw new AiCallError("AI phản hồi quá lâu, đã dừng chờ.");
    throw new AiCallError("Không kết nối được tới địa chỉ AI. Kiểm tra máy chủ AI có đang chạy và website có ra được mạng đó không.");
  }
}

function bearer(apiKey: string | null): Record<string, string> {
  return apiKey ? { authorization: `Bearer ${apiKey}` } : {};
}

function claudeClient(connection: ResolvedConnection, timeout: number) {
  if (!connection.apiKey) throw new AiCallError("Kết nối Claude cần khóa API.");
  return new Anthropic({ apiKey: connection.apiKey, timeout, maxRetries: 1 });
}

function describeClaudeError(error: unknown): never {
  if (error instanceof AiCallError) throw error;
  if (error instanceof Anthropic.AuthenticationError || error instanceof Anthropic.PermissionDeniedError) throw new AiCallError("Khóa API Claude không đúng hoặc không có quyền.");
  if (error instanceof Anthropic.NotFoundError) throw new AiCallError("Không tìm thấy model Claude này. Bấm “Tải danh sách” để chọn đúng tên.");
  if (error instanceof Anthropic.RateLimitError) throw new AiCallError("Claude đang giới hạn tốc độ hoặc tài khoản đã hết hạn mức.");
  if (error instanceof Anthropic.BadRequestError) throw new AiCallError(`Claude từ chối yêu cầu: ${short(error.message)}`);
  if (error instanceof Anthropic.APIConnectionTimeoutError) throw new AiCallError("Claude phản hồi quá lâu, đã dừng chờ.");
  if (error instanceof Anthropic.APIConnectionError) throw new AiCallError("Không kết nối được tới Claude.");
  if (error instanceof Anthropic.APIError) throw new AiCallError(`Claude lỗi ${error.status ?? ""}: ${short(error.message)}`);
  throw new AiCallError("Lỗi không xác định khi gọi Claude.");
}

export async function listModels(connection: ResolvedConnection): Promise<string[]> {
  const base = await endpoint(connection);
  let models: string[] = [];
  switch (connection.provider) {
    case "CLAUDE": {
      try {
        for await (const model of claudeClient(connection, LIST_TIMEOUT).models.list({ limit: 100 })) models.push(model.id);
      } catch (error) { describeClaudeError(error); }
      break;
    }
    case "OPENAI":
    case "OPENAI_COMPATIBLE": {
      const body = await readJson(await request(`${base}/models`, { headers: bearer(connection.apiKey), timeout: LIST_TIMEOUT }));
      models = Array.isArray(body?.data) ? body.data.flatMap((item: { id?: unknown }) => typeof item?.id === "string" ? [item.id] : []) : [];
      break;
    }
    case "GEMINI": {
      if (!connection.apiKey) throw new AiCallError("Kết nối Gemini cần khóa API.");
      let pageToken = "";
      for (let page = 0; page < 5; page += 1) {
        const body = await readJson(await request(`${base}/models?pageSize=1000${pageToken ? `&pageToken=${encodeURIComponent(pageToken)}` : ""}`, { headers: { "x-goog-api-key": connection.apiKey }, timeout: LIST_TIMEOUT }));
        const items = Array.isArray(body?.models) ? body.models as Array<{ name?: unknown; supportedGenerationMethods?: unknown }> : [];
        models.push(...items.flatMap((item) => typeof item.name === "string" && (!Array.isArray(item.supportedGenerationMethods) || item.supportedGenerationMethods.includes("generateContent")) ? [item.name.replace(/^models\//, "")] : []));
        pageToken = typeof body?.nextPageToken === "string" ? body.nextPageToken : "";
        if (!pageToken) break;
      }
      break;
    }
    case "OLLAMA": {
      const body = await readJson(await request(`${base}/api/tags`, { headers: bearer(connection.apiKey), timeout: LIST_TIMEOUT }));
      models = Array.isArray(body?.models) ? body.models.flatMap((item: { name?: unknown }) => typeof item?.name === "string" ? [item.name] : []) : [];
      break;
    }
  }
  return [...new Set(models)].sort((left, right) => left.localeCompare(right));
}

function parseJsonText(text: string) {
  try { return extractJsonObject(text); } catch { throw new AiCallError("AI trả lời nhưng không đúng định dạng JSON. Hãy thử model khác."); }
}

async function runClaude(connection: ResolvedConnection, input: VisionRequest): Promise<VisionResult> {
  const client = claudeClient(connection, VISION_TIMEOUT);
  const useServerFallback = CLAUDE_SERVER_FALLBACK_MODELS.has(connection.model);
  let response: Anthropic.Beta.BetaMessage;
  try {
    response = await client.beta.messages.create({
      model: connection.model,
      max_tokens: input.maxTokens ?? 8000,
      system: input.system,
      messages: [{ role: "user", content: [
        { type: "image", source: { type: "base64", media_type: input.image.mimeType, data: input.image.base64 } },
        { type: "text", text: input.prompt },
      ] }],
      output_config: {
        ...(supportsEffort(connection.model) ? { effort: "low" as const } : {}),
        format: { type: "json_schema", schema: input.schema },
      },
      ...(useServerFallback ? { betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" as const } : {}),
    });
  } catch (error) { describeClaudeError(error); }
  if (response.stop_reason === "refusal") throw new AiCallError("Claude từ chối đọc ảnh này.");
  if (response.stop_reason === "max_tokens") throw new AiCallError("Câu trả lời của AI bị cắt giữa chừng. Hãy thử lại.");
  const text = response.content.flatMap((block) => block.type === "text" ? [block.text] : []).join("");
  return { data: parseJsonText(text), inputTokens: response.usage.input_tokens, outputTokens: response.usage.output_tokens };
}

async function runOpenAi(connection: ResolvedConnection, input: VisionRequest, base: string): Promise<VisionResult> {
  const body = (withSchema: boolean) => JSON.stringify({
    model: connection.model,
    max_completion_tokens: input.maxTokens ?? 8000,
    messages: [
      { role: "system", content: input.system },
      { role: "user", content: [
        { type: "text", text: withSchema ? input.prompt : `${input.prompt}\nKhuôn JSON: ${JSON.stringify(input.schema)}` },
        { type: "image_url", image_url: { url: `data:${input.image.mimeType};base64,${input.image.base64}` } },
      ] },
    ],
    ...(withSchema ? { response_format: { type: "json_schema", json_schema: { name: "ket_qua", schema: input.schema, strict: true } } } : {}),
  });
  const headers = { "content-type": "application/json", ...bearer(connection.apiKey) };
  let response = await request(`${base}/chat/completions`, { method: "POST", headers, body: body(true), timeout: VISION_TIMEOUT });
  // Một số dịch vụ tương thích chưa hỗ trợ json_schema: thử lại bằng lời dặn trong câu hỏi.
  if (response.status === 400 && connection.provider === "OPENAI_COMPATIBLE") {
    response = await request(`${base}/chat/completions`, { method: "POST", headers, body: body(false), timeout: VISION_TIMEOUT });
  }
  const result = await readJson(response) as { choices?: Array<{ finish_reason?: string; message?: { content?: unknown; refusal?: unknown } }>; usage?: { prompt_tokens?: number; completion_tokens?: number } };
  const choice = result.choices?.[0];
  if (typeof choice?.message?.refusal === "string" && choice.message.refusal) throw new AiCallError("AI từ chối đọc ảnh này.");
  if (choice?.finish_reason === "length") throw new AiCallError("Câu trả lời của AI bị cắt giữa chừng. Hãy thử lại.");
  const content = choice?.message?.content;
  const text = typeof content === "string" ? content : Array.isArray(content) ? content.map((part: { text?: unknown }) => typeof part?.text === "string" ? part.text : "").join("") : "";
  return { data: parseJsonText(text), inputTokens: result.usage?.prompt_tokens ?? null, outputTokens: result.usage?.completion_tokens ?? null };
}

async function runGemini(connection: ResolvedConnection, input: VisionRequest, base: string): Promise<VisionResult> {
  if (!connection.apiKey) throw new AiCallError("Kết nối Gemini cần khóa API.");
  const model = connection.model.replace(/^models\//, "");
  const response = await request(`${base}/models/${encodeURIComponent(model)}:generateContent`, {
    method: "POST",
    headers: { "content-type": "application/json", "x-goog-api-key": connection.apiKey },
    timeout: VISION_TIMEOUT,
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: input.system }] },
      contents: [{ role: "user", parts: [
        { inlineData: { mimeType: input.image.mimeType, data: input.image.base64 } },
        { text: `${input.prompt}\nKhuôn JSON: ${JSON.stringify(input.schema)}` },
      ] }],
      generationConfig: { responseMimeType: "application/json", maxOutputTokens: input.maxTokens ?? 8000 },
    }),
  });
  const result = await readJson(response) as {
    promptFeedback?: { blockReason?: string };
    candidates?: Array<{ finishReason?: string; content?: { parts?: Array<{ text?: string; thought?: boolean }> } }>;
    usageMetadata?: { promptTokenCount?: number; candidatesTokenCount?: number };
  };
  if (result.promptFeedback?.blockReason) throw new AiCallError("Gemini từ chối đọc ảnh này.");
  const candidate = result.candidates?.[0];
  if (candidate?.finishReason === "MAX_TOKENS") throw new AiCallError("Câu trả lời của AI bị cắt giữa chừng. Hãy thử lại.");
  const text = candidate?.content?.parts?.filter((part) => !part.thought).map((part) => part.text ?? "").join("") ?? "";
  return { data: parseJsonText(text), inputTokens: result.usageMetadata?.promptTokenCount ?? null, outputTokens: result.usageMetadata?.candidatesTokenCount ?? null };
}

async function runOllama(connection: ResolvedConnection, input: VisionRequest, base: string): Promise<VisionResult> {
  const response = await request(`${base}/api/chat`, {
    method: "POST",
    headers: { "content-type": "application/json", ...bearer(connection.apiKey) },
    timeout: VISION_TIMEOUT,
    body: JSON.stringify({
      model: connection.model,
      stream: false,
      format: input.schema,
      options: { num_predict: input.maxTokens ?? 8000 },
      messages: [
        { role: "system", content: input.system },
        { role: "user", content: input.prompt, images: [input.image.base64] },
      ],
    }),
  });
  const result = await readJson(response) as { message?: { content?: string }; done_reason?: string; prompt_eval_count?: number; eval_count?: number };
  if (result.done_reason === "length") throw new AiCallError("Câu trả lời của AI bị cắt giữa chừng. Hãy thử lại.");
  return { data: parseJsonText(result.message?.content ?? ""), inputTokens: result.prompt_eval_count ?? null, outputTokens: result.eval_count ?? null };
}

export async function runVisionJson(connection: ResolvedConnection, input: VisionRequest): Promise<VisionResult> {
  const base = await endpoint(connection);
  switch (connection.provider) {
    case "CLAUDE": return runClaude(connection, input);
    case "OPENAI":
    case "OPENAI_COMPATIBLE": return runOpenAi(connection, input, base);
    case "GEMINI": return runGemini(connection, input, base);
    case "OLLAMA": return runOllama(connection, input, base);
  }
}

// ---------- Ảnh mẫu cho nút "Kiểm tra" ----------

const crcTable = Array.from({ length: 256 }, (_, index) => {
  let value = index;
  for (let bit = 0; bit < 8; bit += 1) value = value & 1 ? 0xedb88320 ^ (value >>> 1) : value >>> 1;
  return value >>> 0;
});

function crc32(buffer: Buffer) {
  let crc = 0xffffffff;
  for (const byte of buffer) crc = crcTable[(crc ^ byte) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

function pngChunk(type: string, data: Buffer) {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([length, body, crc]);
}

/** Ảnh PNG một màu, dùng để biết model có thật sự đọc được ảnh không. */
export function solidColorPng(size: number, [red, green, blue]: [number, number, number]) {
  const header = Buffer.alloc(13);
  header.writeUInt32BE(size, 0);
  header.writeUInt32BE(size, 4);
  header.set([8, 2, 0, 0, 0], 8);
  const row = Buffer.concat([Buffer.from([0]), Buffer.alloc(size * 3).map((_, index) => [red, green, blue][index % 3])]);
  const pixels = Buffer.concat(Array.from({ length: size }, () => row));
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    pngChunk("IHDR", header),
    pngChunk("IDAT", deflateSync(pixels)),
    pngChunk("IEND", Buffer.alloc(0)),
  ]);
}

/** Gửi một ảnh đỏ và hỏi màu: kiểm tra cùng lúc khóa, model, khả năng đọc ảnh và trả JSON. */
export async function testVisionConnection(connection: ResolvedConnection) {
  const started = Date.now();
  const result = await runVisionJson(connection, {
    system: "Bạn trả lời ngắn gọn bằng JSON.",
    prompt: "Ảnh này có màu gì? Trả về JSON theo khuôn đã cho.",
    image: { base64: solidColorPng(128, [220, 30, 30]).toString("base64"), mimeType: "image/png" },
    schema: { type: "object", additionalProperties: false, required: ["color"], properties: { color: { type: "string", enum: ["red", "green", "blue", "white", "black", "other"] } } },
    maxTokens: 2000,
  });
  const seconds = ((Date.now() - started) / 1000).toFixed(1);
  const color = (result.data as { color?: unknown } | null)?.color;
  if (color !== "red") {
    return { ok: false, message: `Model trả lời được nhưng có vẻ không đọc được ảnh (đáp “${String(color)}” cho ảnh màu đỏ). Hãy chọn model đọc được ảnh.` };
  }
  return { ok: true, message: `Hoạt động tốt: model đọc được ảnh và trả JSON trong ${seconds} giây.` };
}
