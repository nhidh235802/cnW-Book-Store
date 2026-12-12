import { firstMatch, INJECTION_PATTERNS, OFF_TOPIC_PATTERNS } from './patterns';
import { normalize } from './text';

const EMAIL = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;
/** Số điện thoại Việt Nam: 0xxxxxxxxx hoặc +84xxxxxxxxx, cho phép dấu cách/chấm/gạch giữa các số. */
const PHONE = /(?<![\d])(?:\+?84|0)(?:[\s.-]?\d){8,10}(?![\d])/g;

export const EMAIL_PATTERN = EMAIL;
export const PHONE_PATTERN = PHONE;

/**
 * Che email và số điện thoại trước khi văn bản đi bất kỳ đâu (Gemini, cache, log). Free tier của
 * Gemini có thể dùng dữ liệu gửi lên để cải thiện sản phẩm nên không gửi thông tin cá nhân.
 */
export function redactPii(text: string) {
  const redacted = text.replace(EMAIL, '[email]').replace(PHONE, '[số điện thoại]');
  return { text: redacted, changed: redacted !== text };
}

export type InputCheck =
  | { ok: true; text: string; normalized: string; redacted: boolean }
  | { ok: false; reason: 'empty' | 'too_long' | 'injection' | 'off_topic_request'; pattern?: string };

/** Kiểm tra rẻ, không tốn quota: rỗng, quá dài, prompt injection, yêu cầu rõ ràng ngoài phạm vi. */
export function checkInput(raw: string, maxChars: number): InputCheck {
  const trimmed = raw.trim();
  if (!trimmed) return { ok: false, reason: 'empty' };
  if (trimmed.length > maxChars) return { ok: false, reason: 'too_long' };
  const normalized = normalize(trimmed);
  const injection = firstMatch(INJECTION_PATTERNS, trimmed, normalized);
  if (injection) return { ok: false, reason: 'injection', pattern: injection.id };
  const offTopic = firstMatch(OFF_TOPIC_PATTERNS, trimmed, normalized);
  if (offTopic) return { ok: false, reason: 'off_topic_request', pattern: offTopic.id };
  const { text, changed } = redactPii(trimmed);
  return { ok: true, text, normalized: normalize(text), redacted: changed };
}

/** Lịch sử do trình duyệt gửi cũng là dữ liệu không tin cậy: bỏ lượt chứa injection, che PII, cắt độ dài. */
export function sanitizeHistory<T extends { role: 'user' | 'assistant'; text: string }>(
  history: T[],
  turns: number,
  maxChars: number,
) {
  if (turns <= 0) return [];
  return history
    .map((t) => ({ role: t.role, text: t.text.trim().slice(0, t.role === 'user' ? maxChars : maxChars * 3) }))
    .filter((t) => t.text && !firstMatch(INJECTION_PATTERNS, t.text, normalize(t.text)))
    .map((t) => ({ role: t.role, text: redactPii(t.text).text }))
    .slice(-turns);
}
