/** Danh sách loại AI và tác vụ AI. Không chứa bí mật nên dùng được cả ở trình duyệt. */

export const AI_PROVIDERS = {
  CLAUDE: {
    label: "Claude (Anthropic)",
    fixedUrl: "https://api.anthropic.com",
    keyRequired: true,
    hint: "Lấy khóa ở console.anthropic.com → API keys.",
    urlPlaceholder: "",
    suggestedModels: ["claude-opus-5-5", "claude-sonnet-5-5", "claude-haiku-5-5"],
  },
  OPENAI: {
    label: "OpenAI",
    fixedUrl: "https://api.openai.com/v1",
    keyRequired: true,
    hint: "Lấy khóa ở platform.openai.com → API keys.",
    urlPlaceholder: "",
    suggestedModels: [],
  },
  GEMINI: {
    label: "Gemini (Google)",
    fixedUrl: "https://generativelanguage.googleapis.com/v1beta",
    keyRequired: true,
    hint: "Lấy khóa ở aistudio.google.com → Get API key.",
    urlPlaceholder: "",
    suggestedModels: [],
  },
  OLLAMA: {
    label: "Ollama (máy riêng)",
    fixedUrl: null,
    keyRequired: false,
    hint: "Máy chạy Ollama trong nhà hoặc văn phòng. Cần model đọc được ảnh, ví dụ qwen2.5vl hoặc llava.",
    urlPlaceholder: "http://192.168.1.10:11434",
    suggestedModels: [],
  },
  OPENAI_COMPATIBLE: {
    label: "Tương thích OpenAI (OpenRouter, LM Studio…)",
    fixedUrl: null,
    keyRequired: false,
    hint: "Dịch vụ có API giống OpenAI. Nhập địa chỉ gốc, thường kết thúc bằng /v1.",
    urlPlaceholder: "https://openrouter.ai/api/v1",
    suggestedModels: [],
  },
} as const;

export type AiProvider = keyof typeof AI_PROVIDERS;
export const AI_PROVIDER_KEYS = Object.keys(AI_PROVIDERS) as AiProvider[];
export type AiNetworkScope = "INTERNAL" | "PUBLIC";

export function isAiProvider(value: unknown): value is AiProvider {
  return typeof value === "string" && value in AI_PROVIDERS;
}

export const AI_TASKS = {
  receipt_scan: {
    label: "Đọc hóa đơn",
    description: "Chụp hóa đơn hoặc ảnh chuyển khoản, AI điền sẵn số tiền, nơi mua, ngày và nhóm chi để người dùng xem lại trước khi lưu.",
  },
} as const;

export type AiTaskKey = keyof typeof AI_TASKS;

export function isAiTaskKey(value: unknown): value is AiTaskKey {
  return typeof value === "string" && value in AI_TASKS;
}

/** Thông tin kết nối gửi xuống trình duyệt: không bao giờ có khóa. */
export type AiConnectionView = {
  id: string;
  name: string;
  provider: AiProvider;
  baseUrl: string | null;
  model: string;
  enabled: boolean;
  networkScope: AiNetworkScope;
  key: { saved: boolean; readable: boolean; updatedAt: string | null };
  lastTest: { ok: boolean; message: string; at: string } | null;
};

export type AiTaskView = {
  key: AiTaskKey;
  enabled: boolean;
  primaryConnectionId: string | null;
  fallbackConnectionId: string | null;
  dailyLimitPerUser: number;
  extraInstructions: string;
  updatedAt: string | null;
};

export type AiUsageView = {
  id: string;
  createdAt: string;
  userName: string;
  connectionName: string;
  model: string;
  ok: boolean;
  errorMessage: string | null;
  durationMs: number;
  inputTokens: number | null;
  outputTokens: number | null;
};
