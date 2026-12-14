/**
 * Mọi ngưỡng bảo vệ chatbot đọc từ env, có mặc định. KHÔNG hardcode giới hạn của Google:
 * GEMINI_GLOBAL_RPM / GEMINI_GLOBAL_RPD phải điền theo trang Rate limits trong Google AI Studio
 * cho đúng model và gói (free tier) đang dùng.
 */
export interface ChatGuardConfig {
  /** Tên cửa hàng điền vào system instruction. */
  shopName: string;
  /** Kênh liên hệ đưa cho khách khi bot không trả lời được (email/hotline công khai của shop). */
  shopContact: string;
  model: string;
  classifierModel: string;
  useLlmClassifier: boolean;
  maxInputChars: number;
  maxOutputTokens: number;
  historyTurns: number;
  ratePerMinute: number;
  ratePerDay: number;
  globalRpm: number;
  globalRpd: number;
  quotaSafetyRatio: number;
  /** Sau khi Gemini trả 429 (kể cả lần thử lại), ngừng gọi trong bao lâu. */
  quotaCooldownSeconds: number;
  minSimilarity: number;
  cacheTtlSeconds: number;
  geminiTimeoutMs: number;
  /** `memory` (mặc định, đủ cho 1 instance) hoặc `redis` (dùng chung REDIS_URL của app). */
  store: 'memory' | 'redis';
}

type Env = Record<string, string | undefined>;

function int(env: Env, key: string, fallback: number, min = 1) {
  const raw = env[key]?.trim();
  if (!raw) return fallback;
  const value = Number(raw);
  return Number.isInteger(value) && value >= min ? value : fallback;
}

function ratio(env: Env, key: string, fallback: number) {
  const value = Number(env[key]?.trim());
  return env[key]?.trim() && Number.isFinite(value) && value > 0 && value <= 1 ? value : fallback;
}

const text = (env: Env, key: string, fallback: string) => env[key]?.trim() || fallback;

/** Đọc cấu hình; giá trị sai định dạng thì dùng mặc định (không làm sập app). */
export function loadChatGuardConfig(env: Env = process.env): ChatGuardConfig {
  return {
    shopName: text(env, 'CHAT_SHOP_NAME', 'cnW Book Store'),
    shopContact: text(env, 'SHOP_CONTACT', 'trang Liên hệ (/contact)'),
    model: text(env, 'GEMINI_MODEL', 'gemini-3.8-flash'),
    classifierModel: text(env, 'GEMINI_CLASSIFIER_MODEL', 'gemini-3.5-flash-lite'),
    useLlmClassifier: env.CHAT_USE_LLM_CLASSIFIER?.trim() === 'true',
    maxInputChars: int(env, 'CHAT_MAX_INPUT_CHARS', 500),
    maxOutputTokens: int(env, 'CHAT_MAX_OUTPUT_TOKENS', 400),
    historyTurns: int(env, 'CHAT_HISTORY_TURNS', 6, 0),
    ratePerMinute: int(env, 'CHAT_RATE_PER_MINUTE', 8),
    ratePerDay: int(env, 'CHAT_RATE_PER_DAY', 50),
    globalRpm: int(env, 'GEMINI_GLOBAL_RPM', 10),
    globalRpd: int(env, 'GEMINI_GLOBAL_RPD', 200),
    quotaSafetyRatio: ratio(env, 'GEMINI_QUOTA_SAFETY_RATIO', 0.9),
    quotaCooldownSeconds: int(env, 'CHAT_QUOTA_COOLDOWN_SECONDS', 300),
    minSimilarity: ratio(env, 'RAG_MIN_SIMILARITY', 0.6),
    cacheTtlSeconds: int(env, 'CHAT_CACHE_TTL_SECONDS', 86400),
    geminiTimeoutMs: int(env, 'CHAT_GEMINI_TIMEOUT_MS', 15000),
    store: env.CHAT_STORE?.trim() === 'redis' ? 'redis' : 'memory',
  };
}
