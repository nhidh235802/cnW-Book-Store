// Redis giả trong bộ nhớ cho unit test: chỉ hỗ trợ các lệnh mà auth đang dùng.
// TTL tính theo Date.now() nên dùng được với jest.useFakeTimers().
export class FakeRedis {
  private store = new Map<string, { value: string; expiresAt?: number }>();

  private live(key: string) {
    const entry = this.store.get(key);
    if (entry?.expiresAt !== undefined && entry.expiresAt <= Date.now()) {
      this.store.delete(key);
      return undefined;
    }
    return entry;
  }

  async get(key: string) {
    return this.live(key)?.value ?? null;
  }

  async set(key: string, value: string, ...args: (string | number)[]) {
    const existing = this.live(key);
    if (args.includes('NX') && existing) return null;
    let expiresAt: number | undefined;
    const ex = args.indexOf('EX');
    if (ex >= 0) expiresAt = Date.now() + Number(args[ex + 1]) * 1000;
    if (args.includes('KEEPTTL')) expiresAt = existing?.expiresAt;
    this.store.set(key, { value, expiresAt });
    return 'OK';
  }

  async del(...keys: string[]) {
    return keys.filter((k) => this.live(k) && this.store.delete(k)).length;
  }

  async exists(key: string) {
    return this.live(key) ? 1 : 0;
  }

  async incr(key: string) {
    const next = Number((await this.get(key)) ?? 0) + 1;
    const entry = this.live(key);
    this.store.set(key, { value: String(next), expiresAt: entry?.expiresAt });
    return next;
  }

  async expire(key: string, seconds: number) {
    const entry = this.live(key);
    if (!entry) return 0;
    entry.expiresAt = Date.now() + seconds * 1000;
    return 1;
  }

  async ttl(key: string) {
    const entry = this.live(key);
    if (!entry) return -2;
    return entry.expiresAt === undefined
      ? -1
      : Math.ceil((entry.expiresAt - Date.now()) / 1000);
  }

  async scan(_cursor: string, _match: string, pattern: string) {
    const re = new RegExp('^' + pattern.replace(/\*/g, '.*') + '$');
    const keys = [...this.store.keys()].filter((k) => this.live(k) && re.test(k));
    return ['0', keys] as [string, string[]];
  }
}
