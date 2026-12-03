import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import type { Response } from 'express';
import type Redis from 'ioredis';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { DataSource } from 'typeorm';
import { hasTestDb, openTestDb, resetDb, seed } from '../testing/test-db';
import { AdminReportsController } from './admin-reports.controller';
import { ExportReportQueryDto } from './admin-reports.dto';
import { AdminReportsService } from './admin-reports.service';

// Không cache: mỗi lần gọi phải đọc DB.
const redis = { get: async () => null, set: async () => 'OK' } as unknown as Redis;

const range = { from: '2026-03-01', to: '2026-03-31' };

/** Chạy trên Postgres cục bộ (xem testing/test-db.ts); bỏ qua nếu không đặt ADMIN_TEST_DATABASE_URL. */
describe.skipIf(!hasTestDb)('Reports and CSV export on local Postgres', () => {
  let ds: DataSource;
  let reports: AdminReportsService;
  let controller: AdminReportsController;
  let buyer: string;

  beforeAll(async () => {
    ds = await openTestDb();
    reports = new AdminReportsService(ds, redis);
    controller = new AdminReportsController(reports);
  }, 30000);

  afterAll(async () => {
    await ds?.destroy();
  });

  beforeEach(async () => {
    await resetDb(ds);
    buyer = await seed.user(ds, 'Khách', 'khach@test.local');
  });

  /** Đơn COD đã hoàn tất, ép `completed_at` về thời điểm cần kiểm tra. */
  async function sale(bookId: string, completedAt: string, quantity = 1) {
    const order = await seed.order(ds, {
      bookId,
      userId: buyer,
      quantity,
      createdAt: completedAt,
      path: ['confirmed', 'shipping', 'delivered', 'completed'],
    });
    await ds.query('update orders set completed_at = $2 where id = $1', [order.id, completedAt]);
    return order;
  }

  async function exportCsv(query: Record<string, unknown>) {
    let body = '';
    const headers: Record<string, string> = {};
    const res = {
      setHeader: (name: string, value: string) => (headers[name] = value),
      send: (value: string) => (body = value),
    } as unknown as Response;
    await controller.export({ ...range, ...query } as ExportReportQueryDto, res);
    expect(body.startsWith('﻿')).toBe(true);
    return { lines: body.slice(1).split('\n'), headers };
  }

  it('never lets a text cell start a spreadsheet formula', async () => {
    const titles = ['=HYPERLINK("http://x","y")', '+1+1', '-2+3', '@SUM(A1)', 'Safe;=1+1', 'Ordinary - book'];
    for (const [index, title] of titles.entries()) {
      const book = await seed.book(ds, { title });
      await sale(book, '2026-03-05T05:00:00Z', titles.length - index);
    }

    const { lines } = await exportCsv({ report: 'best-sellers' });
    const body = lines.slice(1).join('\n');
    expect(body).toContain(`"'=HYPERLINK(""http://x"",""y"")"`);
    expect(body).toContain(`"'+1+1"`);
    expect(body).toContain(`"'-2+3"`);
    expect(body).toContain(`"'@SUM(A1)"`);
    // Excel dùng `;` làm dấu tách ở nhiều máy: phần sau `;` cũng không được thành công thức.
    expect(body).toContain(`"Safe;'=1+1"`);
    expect(body).toContain('"Ordinary - book"');
  });

  it('leaves numbers as numbers', async () => {
    const book = await seed.book(ds, { title: 'Sách' });
    await sale(book, '2026-03-05T05:00:00Z', 2);

    const { lines, headers } = await exportCsv({ report: 'revenue' });
    expect(lines).toEqual(['period,revenue,orderCount', '"2026-03-05",230000,1']);
    expect(headers['Content-Disposition']).toBe('attachment; filename="revenue-2026-03-01-2026-03-31.csv"');
  });

  it('exports a header row even when the period has no data', async () => {
    expect((await exportCsv({ report: 'revenue' })).lines).toEqual(['period,revenue,orderCount']);
    expect((await exportCsv({ report: 'best-sellers' })).lines).toEqual([
      'bookId,title,slug,coverUrl,quantitySold,revenue',
    ]);
    expect((await exportCsv({ report: 'coupons' })).lines).toEqual([
      'code,description,discountType,usedCount,totalDiscount',
    ]);
  });

  it('exports best sellers up to the requested limit', async () => {
    for (let i = 0; i < 12; i += 1) {
      await sale(await seed.book(ds, { title: `Sách ${i}` }), '2026-03-05T05:00:00Z');
    }
    const errors = await validate(
      plainToInstance(ExportReportQueryDto, { report: 'best-sellers', limit: '12' }),
      { whitelist: true, forbidNonWhitelisted: true },
    );
    expect(errors).toEqual([]);
    expect((await exportCsv({ report: 'best-sellers', limit: 12 })).lines).toHaveLength(13);
    expect((await exportCsv({ report: 'best-sellers' })).lines).toHaveLength(11);
  });

  async function coupon(code: string, description: string | null) {
    const [row] = (await ds.query(
      `insert into coupons(code, description, discount_type, discount_value, starts_at, ends_at)
       values ($1, $2, 'fixed', 10000, '2026-01-01', '2027-01-01') returning id`,
      [code, description],
    )) as { id: string }[];
    return row.id;
  }

  async function use(couponId: string, orderId: string, amount: number, released = false) {
    await ds.query(
      `insert into coupon_usages(coupon_id, order_id, user_id, discount_amount, released_at)
       values ($1, $2, $3, $4, $5)`,
      [couponId, orderId, buyer, amount, released ? new Date() : null],
    );
  }

  it('reports coupon use, without released uses, and exports it safely', async () => {
    const book = await seed.book(ds, { title: 'Sách' });
    const used = await coupon('SALE10', '=2+5');
    const once = await coupon('ONCE', null);
    await use(used, (await sale(book, '2026-03-02T05:00:00Z')).id, 10000);
    await use(used, (await sale(book, '2026-03-03T05:00:00Z')).id, 5000);
    await use(used, (await sale(book, '2026-03-04T05:00:00Z')).id, 10000, true);
    await use(once, (await sale(book, '2026-03-04T05:00:00Z')).id, 7000);
    await use(once, (await sale(book, '2026-01-04T05:00:00Z')).id, 7000);

    expect(await reports.coupons(range)).toEqual([
      { code: 'SALE10', description: '=2+5', discountType: 'fixed', usedCount: 2, totalDiscount: 15000 },
      { code: 'ONCE', description: null, discountType: 'fixed', usedCount: 1, totalDiscount: 7000 },
    ]);
    expect((await exportCsv({ report: 'coupons' })).lines).toEqual([
      'code,description,discountType,usedCount,totalDiscount',
      `"SALE10","'=2+5","fixed",2,15000`,
      '"ONCE",,"fixed",1,7000',
    ]);
  });

  it('groups revenue and order counts by week (Monday) and by month', async () => {
    const book = await seed.book(ds, { title: 'Sách' });
    await sale(book, '2026-03-01T05:00:00Z'); // Chủ nhật: thuộc tuần bắt đầu 23/02
    await sale(book, '2026-03-02T05:00:00Z');
    await sale(book, '2026-03-08T16:59:00Z'); // 23:59 Chủ nhật 08/03 giờ VN
    await sale(book, '2026-03-08T17:00:00Z'); // 00:00 thứ Hai 09/03 giờ VN

    expect(await reports.revenue({ ...range, groupBy: 'week' })).toEqual([
      { period: '2026-02-23', revenue: 130000, orderCount: 1 },
      { period: '2026-03-02', revenue: 260000, orderCount: 2 },
      { period: '2026-03-09', revenue: 130000, orderCount: 1 },
    ]);
    expect(await reports.ordersOverTime({ ...range, groupBy: 'month' })).toEqual([
      { period: '2026-03-01', orderCount: 4 },
    ]);
  });
});
