import type { ChatGuardConfig } from './config';
import type { CounterStore } from './counter-store';
import { DAY_TTL_SECONDS, minuteWindow, MINUTE_TTL_SECONDS, vietnamDay } from './time';

export type RateResult = { ok: true } | { ok: false; reason: 'rate_minute' | 'rate_day' };

/**
 * Giới hạn số tin nhắn của MỘT khách (khóa = shop + user id, hoặc IP khi chưa đăng nhập).
 * Hai cửa sổ cố định: theo phút và theo ngày (giờ Việt Nam). Tin nhắn bị chặn vẫn được đếm,
 * nên spam liên tục không làm cửa sổ mở lại sớm hơn.
 */
export async function checkUserRate(
  store: CounterStore,
  clientKey: string,
  config: Pick<ChatGuardConfig, 'ratePerMinute' | 'ratePerDay'>,
  now = Date.now(),
): Promise<RateResult> {
  const minute = await store.incr(`rate:m:${minuteWindow(now)}:${clientKey}`, MINUTE_TTL_SECONDS);
  if (minute > config.ratePerMinute) return { ok: false, reason: 'rate_minute' };
  const day = await store.incr(`rate:d:${vietnamDay(now)}:${clientKey}`, DAY_TTL_SECONDS);
  if (day > config.ratePerDay) return { ok: false, reason: 'rate_day' };
  return { ok: true };
}
