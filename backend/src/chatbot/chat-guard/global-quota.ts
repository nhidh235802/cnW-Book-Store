import type { ChatGuardConfig } from './config';
import type { CounterStore } from './counter-store';
import { DAY_TTL_SECONDS, minuteWindow, MINUTE_TTL_SECONDS, pacificDay } from './time';

export type QuotaConfig = Pick<
  ChatGuardConfig,
  'globalRpm' | 'globalRpd' | 'quotaSafetyRatio' | 'quotaCooldownSeconds'
>;

export interface QuotaUsage {
  pacificDay: string;
  minuteUsed: number;
  minuteCap: number;
  dayUsed: number;
  dayCap: number;
  coolingDown: boolean;
}

const COOLDOWN_KEY = 'quota:cooldown';

/**
 * Bộ đếm số lần gọi Gemini của TOÀN app (mọi khách cộng lại), để không chạm giới hạn free tier.
 * Dừng ở `quotaSafetyRatio` × giới hạn (vd. 0.9 × 10 RPM = 9) để chừa biên an toàn.
 * Ngày tính theo giờ Pacific vì quota ngày của Google reset theo giờ này (xem time.ts).
 * Tính chung mọi lần gọi generateContent (cả model trả lời lẫn model phân loại), một cách thận trọng.
 * Repo không dùng API embedding của Gemini nên không có bộ đếm embedding.
 */
export class GlobalQuota {
  constructor(
    private readonly store: CounterStore,
    private readonly config: QuotaConfig,
    private readonly now: () => number = Date.now,
  ) {}

  private keys() {
    const t = this.now();
    return { minute: `quota:m:${minuteWindow(t)}`, day: `quota:d:${pacificDay(t)}`, day0: pacificDay(t) };
  }

  private caps() {
    const { globalRpm, globalRpd, quotaSafetyRatio } = this.config;
    return {
      minute: Math.max(1, Math.floor(globalRpm * quotaSafetyRatio)),
      day: Math.max(1, Math.floor(globalRpd * quotaSafetyRatio)),
    };
  }

  /** Giữ một lượt gọi. false = đã chạm ngưỡng an toàn hoặc đang tạm nghỉ sau 429: không được gọi. */
  async tryReserve(): Promise<boolean> {
    if (await this.store.get(COOLDOWN_KEY)) return false;
    const { minute, day } = this.keys();
    const caps = this.caps();
    // Tăng trước rồi mới so: hai request đồng thời không thể cùng lọt qua ngưỡng
    // (kiểu "đọc rồi tăng" thì có thể). Lượt bị từ chối làm số đếm vượt ngưỡng một chút: vô hại.
    if ((await this.store.incr(minute, MINUTE_TTL_SECONDS)) > caps.minute) return false;
    return (await this.store.incr(day, DAY_TTL_SECONDS)) <= caps.day;
  }

  /** Google đã trả 429: coi như hết quota trong `quotaCooldownSeconds` giây. */
  async markExhausted() {
    await this.store.set(COOLDOWN_KEY, '1', this.config.quotaCooldownSeconds);
  }

  async usage(): Promise<QuotaUsage> {
    const { minute, day, day0 } = this.keys();
    const caps = this.caps();
    const [m, d, cooldown] = await Promise.all([
      this.store.get(minute),
      this.store.get(day),
      this.store.get(COOLDOWN_KEY),
    ]);
    return {
      pacificDay: day0,
      minuteUsed: Math.min(Number(m ?? 0), caps.minute),
      minuteCap: caps.minute,
      dayUsed: Math.min(Number(d ?? 0), caps.day),
      dayCap: caps.day,
      coolingDown: !!cooldown,
    };
  }
}
