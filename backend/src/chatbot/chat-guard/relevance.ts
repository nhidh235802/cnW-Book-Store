import { DOMAIN_TERMS } from './patterns';
import { hasWord } from './text';

export interface Relevance {
  /** Tỷ lệ từ khóa (từ đơn) của câu hỏi xuất hiện trong dữ liệu tìm được, 0–1. */
  score: number;
  /** Câu hỏi có từ thuộc lĩnh vực mua sách / dịch vụ của shop. */
  domainHit: boolean;
  /**
   * in_scope: gọi Gemini. out_of_scope: trả câu mẫu, không gọi Gemini.
   * uncertain: điểm lưng chừng (≥ nửa ngưỡng); chỉ hỏi model phân loại nếu CHAT_USE_LLM_CLASSIFIER=true.
   */
  decision: 'in_scope' | 'out_of_scope' | 'uncertain';
}

/**
 * Thay cho điểm similarity của vector search: repo này tìm theo từ khóa, nên "độ liên quan" là độ phủ
 * từ khóa của câu hỏi trên các tài liệu đã lấy (sách khớp + văn bản chính sách).
 * `normalizedQuestion` và `documents` đều phải đã qua `normalize()`.
 */
export function assessRelevance(
  normalizedQuestion: string,
  terms: string[],
  documents: string[],
  minSimilarity: number,
): Relevance {
  const domainHit = DOMAIN_TERMS.some((t) => hasWord(normalizedQuestion, t));
  const words = [...new Set(terms.filter((t) => !t.includes(' ')))];
  const covered = words.filter((w) => documents.some((d) => hasWord(d, w))).length;
  const score = words.length ? covered / words.length : 0;
  const decision =
    domainHit || score >= minSimilarity
      ? 'in_scope'
      : score >= minSimilarity / 2
        ? 'uncertain'
        : 'out_of_scope';
  return { score, domainHit, decision };
}
