import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import Redis from 'ioredis';
import { Repository } from 'typeorm';
import { SystemSetting } from '../entities';
import { InjectRedis } from '../redis/redis.module';
import { RedisKeys } from '../redis/redis.keys';

const CACHE_TTL_SECONDS = 60;

/** Mốc bật job đơn hàng lần đầu: dữ liệu nội bộ, không trả qua API cấu hình. */
export const ORDER_JOBS_ENABLED_AT_KEY = 'order_jobs_enabled_at';

/** Đọc `system_settings` (giá trị jsonb) có cache Redis ngắn hạn. */
@Injectable()
export class SettingsService {
  constructor(
    @InjectRepository(SystemSetting)
    private readonly repo: Repository<SystemSetting>,
    @InjectRedis() private readonly redis: Redis,
  ) {}

  async all(): Promise<Record<string, unknown>> {
    const cached = await this.redis.get(RedisKeys.settings());
    if (cached) return JSON.parse(cached) as Record<string, unknown>;

    const rows = await this.repo.find();
    const map = Object.fromEntries(
      rows
        .filter((r) => r.key !== ORDER_JOBS_ENABLED_AT_KEY)
        .map((r) => [r.key, r.value]),
    );
    await this.redis.set(
      RedisKeys.settings(),
      JSON.stringify(map),
      'EX',
      CACHE_TTL_SECONDS,
    );
    return map;
  }

  async get<T>(key: string): Promise<T> {
    const all = await this.all();
    if (!(key in all)) throw new Error(`Thiếu system_settings.${key}`);
    return all[key] as T;
  }

  async update(key: string, value: unknown) {
    await this.updateMany({ [key]: value });
  }

  /** Ghi nhiều key trong MỘT transaction (all-or-nothing): lỗi giữa chừng không để lại cấu hình nửa vời. */
  async updateMany(entries: Record<string, unknown>) {
    const rows = Object.entries(entries).map(([key, value]) => ({ key, value }));
    if (rows.length === 0) return;
    // save() trên một mảng chạy trong một transaction.
    await this.repo.save(rows);
    await this.redis.del(RedisKeys.settings());
  }

  shippingFee() {
    return this.get<number>('shipping_fee');
  }
  returnWindowDays() {
    return this.get<number>('return_window_days');
  }
  bankingQrTtlMinutes() {
    return this.get<number>('banking_qr_ttl_minutes');
  }
  refusedRestockDays() {
    return this.get<number>('refused_restock_days');
  }
  lowStockThreshold() {
    return this.get<number>('low_stock_threshold');
  }
}
