import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import type Redis from 'ioredis';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { DataSource } from 'typeorm';
import type { SettingsService } from '../../settings/settings.service';
import { AdminReportsService } from '../reports/admin-reports.service';
import { hasTestDb, openTestDb, resetDb, seed } from '../testing/test-db';
import { DashboardTopSellingQueryDto } from './admin-dashboard.dto';
import { AdminDashboardService } from './admin-dashboard.service';

const settings = { lowStockThreshold: async () => 5 } as unknown as SettingsService;
// Không cache: mỗi lần gọi phải đọc DB.
const redis = { get: async () => null, set: async () => 'OK' } as unknown as Redis;

const range = { from: '2026-03-01', to: '2026-03-31' };

/** Chạy trên Postgres cục bộ (xem testing/test-db.ts); bỏ qua nếu không đặt ADMIN_TEST_DATABASE_URL. */
describe.skipIf(!hasTestDb)('Dashboard and report figures on local Postgres', () => {
  let ds: DataSource;
  let reports: AdminReportsService;
  let dashboard: AdminDashboardService;

  beforeAll(async () => {
    ds = await openTestDb();
    reports = new AdminReportsService(ds, redis);
    dashboard = new AdminDashboardService(ds, settings, reports);
  }, 30000);

  afterAll(async () => {
    await ds?.destroy();
  });

  beforeEach(async () => {
    await resetDb(ds);
  });

  async function account(
    email: string,
    o: { verified?: boolean; deleted?: boolean; role?: string; status?: string; createdAt?: string } = {},
  ) {
    const verified = o.verified ?? true;
    await ds.query(
      `insert into users(email, password_hash, full_name, role, status, email_verified_at, deleted_at, created_at)
       values ($1, 'x', 'N', $2, $3, $4, $5, $6)`,
      [
        email,
        o.role ?? 'user',
        o.status ?? (verified ? 'active' : 'unverified'),
        verified ? new Date() : null,
        o.deleted ? new Date() : null,
        o.createdAt ?? '2026-03-10T05:00:00Z',
      ],
    );
  }

  it('counts new customers as verified, undeleted user accounts created in the range', async () => {
    await account('a@test.local');
    await account('locked@test.local', { status: 'locked' });
    await account('unverified@test.local', { verified: false });
    await account('deleted@test.local', { deleted: true });
    await account('admin@test.local', { role: 'admin' });
    await account('old@test.local', { createdAt: '2026-01-10T05:00:00Z' });

    expect((await dashboard.summary(range)).newCustomers.value).toBe(2);
    expect((await reports.summary(range)).newCustomers).toBe(2);
  });

  /** Đơn COD đã hoàn tất, ép `completed_at` về thời điểm cần kiểm tra. */
  async function sale(bookId: string, userId: string, quantity: number, completedAt: string) {
    const { id } = await seed.order(ds, {
      bookId,
      userId,
      quantity,
      path: ['confirmed', 'shipping', 'delivered', 'completed'],
    });
    await ds.query('update orders set completed_at = $2 where id = $1', [id, completedAt]);
  }

  it('ranks top sellers over the same range as the books-sold figure', async () => {
    const buyer = await seed.user(ds, 'Khách', 'khach@test.local');
    const march = await seed.book(ds, { title: 'Tháng ba' });
    const second = await seed.book(ds, { title: 'Bán kém hơn' });
    const january = await seed.book(ds, { title: 'Tháng một' });
    await sale(march, buyer, 3, '2026-03-05T05:00:00Z');
    await sale(second, buyer, 1, '2026-03-31T16:59:00Z'); // 23:59 ngày cuối theo giờ VN
    await sale(january, buyer, 9, '2026-01-05T05:00:00Z');

    const top = (await dashboard.topSelling({ ...range, limit: 5 })) as { title: string; quantitySold: number }[];
    expect(top.map((b) => [b.title, b.quantitySold])).toEqual([
      ['Tháng ba', 3],
      ['Bán kém hơn', 1],
    ]);
    expect((await dashboard.summary(range)).booksSold.value).toBe(4);
    expect(await dashboard.topSelling({ ...range, limit: 1 })).toMatchObject([{ title: 'Tháng ba' }]);
  });

  it('validates from, to and limit on the top-selling query', async () => {
    const invalid = async (query: Record<string, unknown>) =>
      (await validate(plainToInstance(DashboardTopSellingQueryDto, query), { forbidNonWhitelisted: true, whitelist: true })).map(
        (e) => e.property,
      );
    expect(await invalid({ ...range, limit: '5' })).toEqual([]);
    expect(await invalid({ from: '01/03/2026' })).toEqual(['from']);
    expect(await invalid({ limit: '21' })).toEqual(['limit']);
  });
});
