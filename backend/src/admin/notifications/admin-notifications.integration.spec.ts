import 'reflect-metadata';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { DataSource } from 'typeorm';
import { hasTestDb, openTestDb, resetDb, seed } from '../testing/test-db';
import { AdminNotificationsService } from './admin-notifications.service';

/** Chạy trên Postgres cục bộ (xem testing/test-db.ts); bỏ qua nếu không đặt ADMIN_TEST_DATABASE_URL. */
describe.skipIf(!hasTestDb)('Admin notifications on local Postgres', () => {
  let ds: DataSource;
  let service: AdminNotificationsService;

  beforeAll(async () => {
    ds = await openTestDb();
    service = new AdminNotificationsService(ds);
  }, 30000);

  afterAll(async () => {
    await ds?.destroy();
  });

  beforeEach(async () => {
    await resetDb(ds);
  });

  const none = { returnRequests: 0, complaints: 0, contactMessages: 0, reviews: 0, orders: 0, total: 0 };

  it('is all zeros when nothing is waiting', async () => {
    expect(await service.pending()).toEqual(none);
  });

  it('counts only the work that is still waiting', async () => {
    const book = await seed.book(ds, { title: 'Sách' });
    const other = await seed.book(ds, { title: 'Sách khác' });
    const userId = await seed.user(ds, 'Khách', 'khach@test.local');
    const delivered = ['confirmed', 'shipping', 'delivered'];

    // Đơn: 2 chờ xác nhận (COD), 1 đã xác nhận, 1 chờ thanh toán (banking).
    await seed.order(ds, { bookId: book, userId });
    await seed.order(ds, { bookId: book, userId });
    await seed.order(ds, { bookId: book, userId, path: ['confirmed'] });
    await seed.order(ds, { bookId: book, method: 'banking' });

    // Trả hàng: 1 đang chờ duyệt, 1 đã bị từ chối (DB bắt yêu cầu bắt đầu ở `requested`).
    for (const rejected of [false, true]) {
      const order = await seed.order(ds, { bookId: book, userId, path: delivered });
      await ds.query(
        `insert into return_requests(order_id, user_id, reason, seal_confirmed) values ($1, $2, 'Rách bìa', true)`,
        [order.id, userId],
      );
      if (rejected) {
        await ds.query(
          `update return_requests set status = 'rejected', admin_note = 'Không hợp lệ', reviewed_at = now() where order_id = $1`,
          [order.id],
        );
      }
    }

    for (const status of ['new', 'new', 'new', 'in_progress']) {
      await ds.query(
        `insert into complaints(user_id, type, subject, content, status) values ($1, 'other', 'Chủ đề', 'Nội dung', $2)`,
        [userId, status],
      );
    }

    for (const [i, status] of ['new', 'in_progress', 'closed'].entries()) {
      await ds.query(
        `insert into contact_messages(access_token_hash, name, email, subject, message, status)
         values ($1, 'Vãng lai', 'a@test.local', 'Chủ đề', 'Nội dung', $2)`,
        [`hash-${i}`, status],
      );
    }

    for (const [bookId, status] of [
      [book, 'pending'],
      [other, 'approved'],
    ]) {
      await ds.query('insert into reviews(user_id, book_id, rating, status) values ($1, $2, 5, $3)', [
        userId,
        bookId,
        status,
      ]);
    }

    expect(await service.pending()).toEqual({
      returnRequests: 1,
      complaints: 3,
      contactMessages: 1,
      reviews: 1,
      orders: 2,
      total: 8,
    });
  });
});
