import type Redis from 'ioredis';

/**
 * Kho đếm và cache cho chatbot. Mặc định nằm trong bộ nhớ process (đủ cho 1 instance Render).
 * Chạy nhiều instance thì đổi sang RedisCounterStore (CHAT_STORE=redis) để các instance đếm chung.
 */
export interface CounterStore {
  /** Tăng 1 và trả giá trị mới; khóa mới tạo thì hết hạn sau `ttlSeconds`. */
  incr(key: string, ttlSeconds: number): Promise<number>;
  get(key: string): Promise<string | null>;
  set(key: string, value: string, ttlSeconds: number): Promise<void>;
}

type Entry = { value: string; expiresAt: number };

export class MemoryCounterStore implements CounterStore {
  private readonly map = new Map<string, Entry>();
  private writes = 0;

  constructor(private readonly now: () => number = Date.now) {}

  private live(key: string) {
    const entry = this.map.get(key);
    if (entry && entry.expiresAt <= this.now()) {
      this.map.delete(key);
      return undefined;
    }
    return entry;
  }

  /** Dọn khóa hết hạn định kỳ để bộ nhớ không phình theo số IP. */
  private sweep() {
    if (++this.writes % 500 !== 0) return;
    const now = this.now();
    for (const [key, entry] of this.map) if (entry.expiresAt <= now) this.map.delete(key);
  }

  async incr(key: string, ttlSeconds: number) {
    const entry = this.live(key);
    const value = Number(entry?.value ?? 0) + 1;
    this.map.set(key, {
      value: String(value),
      expiresAt: entry?.expiresAt ?? this.now() + ttlSeconds * 1000,
    });
    this.sweep();
    return value;
  }

  async get(key: string) {
    return this.live(key)?.value ?? null;
  }

  async set(key: string, value: string, ttlSeconds: number) {
    this.map.set(key, { value, expiresAt: this.now() + ttlSeconds * 1000 });
    this.sweep();
  }

  get size() {
    return this.map.size;
  }
}

export class RedisCounterStore implements CounterStore {
  constructor(
    private readonly redis: Redis,
    private readonly prefix = 'chat:',
  ) {}

  async incr(key: string, ttlSeconds: number) {
    const k = this.prefix + key;
    const value = await this.redis.incr(k);
    if (value === 1) await this.redis.expire(k, ttlSeconds);
    return value;
  }

  get(key: string) {
    return this.redis.get(this.prefix + key);
  }

  async set(key: string, value: string, ttlSeconds: number) {
    await this.redis.set(this.prefix + key, value, 'EX', ttlSeconds);
  }
}
