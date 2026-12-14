import type { CounterStore } from './counter-store';
import { DAY_TTL_SECONDS, vietnamDay } from './time';

/** Mọi lý do một tin nhắn bị chặn hoặc được trả lời bằng câu mẫu. */
export const BLOCK_REASONS = [
  'rate_minute',
  'rate_day',
  'empty',
  'too_long',
  'injection',
  'off_topic_request',
  'greeting',
  'unsupported_action',
  'unsupported_query',
  'out_of_scope',
  'classifier_rejected',
  'quota',
  'gemini_rate_limited',
  'gemini_blocked',
  'gemini_error',
  'output_filtered',
] as const;
export type BlockReason = (typeof BLOCK_REASONS)[number];

/**
 * Một dòng log JSON cho mỗi tin nhắn. KHÔNG chứa nội dung tin nhắn, API key, system prompt hay PII:
 * khách được nhận diện bằng hash (không phải IP / user id thô).
 */
export interface ChatLogEntry {
  ts: string;
  shop: string;
  client: 'member' | 'guest';
  clientHash: string;
  blockedAt?: string;
  reason?: BlockReason;
  detail?: string;
  cacheHit: boolean;
  geminiCalls: number;
  relevance?: number;
  inputChars: number;
  latencyMs: number;
}

const DAY_KEY = (day: string, field: string) => `stats:${day}:${field}`;

/** Bộ đếm thống kê theo ngày (giờ Việt Nam) cho route admin. */
export class ChatStats {
  constructor(
    private readonly store: CounterStore,
    private readonly now: () => number = Date.now,
  ) {}

  async record(entry: ChatLogEntry) {
    const day = vietnamDay(this.now());
    const bump = (field: string) => this.store.incr(DAY_KEY(day, field), DAY_TTL_SECONDS);
    await bump('messages');
    if (entry.cacheHit) await bump('cache_hit');
    if (entry.reason) await bump(`blocked:${entry.reason}`);
    for (let i = 0; i < entry.geminiCalls; i++) await bump('gemini_calls');
  }

  async today() {
    const day = vietnamDay(this.now());
    const read = async (field: string) => Number((await this.store.get(DAY_KEY(day, field))) ?? 0);
    const blocked: Partial<Record<BlockReason, number>> = {};
    for (const reason of BLOCK_REASONS) {
      const n = await read(`blocked:${reason}`);
      if (n) blocked[reason] = n;
    }
    return {
      day,
      messages: await read('messages'),
      cacheHits: await read('cache_hit'),
      geminiCalls: await read('gemini_calls'),
      blocked,
    };
  }
}
