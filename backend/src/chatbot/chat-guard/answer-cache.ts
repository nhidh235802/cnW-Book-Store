import { createHash } from 'node:crypto';
import type { CounterStore } from './counter-store';
import { normalize } from './text';

export interface CachedAnswer {
  answer: string;
  books: unknown[];
}

const sha = (s: string) => createHash('sha256').update(s).digest('hex');
const GENERATION_KEY = 'cache:gen';
const GENERATION_TTL = 365 * 86400;

/** "Phí ship bao nhiêu??" và "phi  ship bao nhieu" là cùng một câu hỏi. */
export const normalizeQuestion = (question: string) => normalize(question);

/**
 * Cache câu trả lời theo (shop, câu hỏi chuẩn hóa, dấu vân tay ngữ cảnh). Dấu vân tay là hash của
 * toàn bộ dữ liệu đã lấy từ DB, nên khi giá, tồn kho hay chính sách đổi thì khóa đổi theo và câu cũ
 * không bao giờ được dùng lại. `clear()` xóa toàn bộ (tăng số thế hệ) khi cần làm mới thủ công.
 */
export class AnswerCache {
  constructor(
    private readonly store: CounterStore,
    private readonly ttlSeconds: number,
    private readonly shop = 'cnw',
  ) {}

  private async key(question: string, contextFingerprint: string) {
    const generation = (await this.store.get(GENERATION_KEY)) ?? '0';
    return `cache:${this.shop}:${generation}:${sha(`${normalizeQuestion(question)}\n${contextFingerprint}`)}`;
  }

  async get(question: string, contextFingerprint: string): Promise<CachedAnswer | null> {
    const raw = await this.store.get(await this.key(question, contextFingerprint));
    if (!raw) return null;
    try {
      return JSON.parse(raw) as CachedAnswer;
    } catch {
      return null;
    }
  }

  async set(question: string, contextFingerprint: string, value: CachedAnswer) {
    await this.store.set(await this.key(question, contextFingerprint), JSON.stringify(value), this.ttlSeconds);
  }

  async clear() {
    await this.store.incr(GENERATION_KEY, GENERATION_TTL);
  }
}

export const fingerprint = (context: string) => sha(context);
