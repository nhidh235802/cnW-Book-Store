import { normalize } from './text';

export type OutputCheck =
  | { ok: true }
  | { ok: false; reason: 'prompt_leak' | 'secret_leak' | 'pii_leak' };

const SHINGLE_WORDS = 8;
const API_KEY_LIKE = /AIza[0-9A-Za-z_-]{6,}|\bsk-[A-Za-z0-9]{16,}|\bAIza\b/;
const EMAILS = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;
const PHONES = /(?<![\d])(?:\+?84|0)(?:[\s.-]?\d){8,10}(?![\d])/g;
const digits = (s: string) => s.replace(/\D/g, '');

/** Mọi cụm 8 từ liên tiếp của system instruction (đã chuẩn hóa), trừ các câu model được phép nói nguyên văn. */
export function promptShingles(systemPrompt: string, allowedPhrases: string[] = []) {
  let source = systemPrompt;
  for (const phrase of allowedPhrases) source = source.split(phrase).join(' | ');
  const shingles = new Set<string>();
  for (const part of source.split('|')) {
    const words = normalize(part).split(' ').filter(Boolean);
    for (let i = 0; i + SHINGLE_WORDS <= words.length; i++)
      shingles.add(words.slice(i, i + SHINGLE_WORDS).join(' '));
  }
  return shingles;
}

/**
 * Kiểm tra câu trả lời của model trước khi đưa cho khách:
 * - trùng đáng kể với system instruction (một cụm 8 từ liên tiếp) → lộ hướng dẫn;
 * - chuỗi giống API key;
 * - email / số điện thoại không có trong dữ liệu ngữ cảnh hay kênh liên hệ công khai của shop.
 */
export function checkOutput(
  answer: string,
  opts: { shingles: Set<string>; allowedText: string },
): OutputCheck {
  if (API_KEY_LIKE.test(answer)) return { ok: false, reason: 'secret_leak' };

  const words = normalize(answer).split(' ').filter(Boolean);
  for (let i = 0; i + SHINGLE_WORDS <= words.length; i++)
    if (opts.shingles.has(words.slice(i, i + SHINGLE_WORDS).join(' '))) return { ok: false, reason: 'prompt_leak' };

  const allowed = opts.allowedText.toLowerCase();
  const allowedDigits = digits(opts.allowedText);
  for (const email of answer.match(EMAILS) ?? [])
    if (!allowed.includes(email.toLowerCase())) return { ok: false, reason: 'pii_leak' };
  for (const phone of answer.match(PHONES) ?? [])
    if (!allowedDigits.includes(digits(phone))) return { ok: false, reason: 'pii_leak' };

  return { ok: true };
}
