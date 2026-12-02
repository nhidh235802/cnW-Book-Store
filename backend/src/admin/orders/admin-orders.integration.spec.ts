import 'reflect-metadata';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { DataSource } from 'typeorm';
import { Order, OrderStatus, PaymentMethod } from '../../entities';
import type { MailService } from '../../mail/mail.service';
import { hasTestDb, openTestDb, resetDb, seed } from '../testing/test-db';
import { AdminOrderQueryDto, ADMIN_TARGET_STATUSES, UpdateOrderStatusDto } from './admin-orders.dto';
import { AdminOrdersService } from './admin-orders.service';

function query(params: Partial<AdminOrderQueryDto> = {}): AdminOrderQueryDto {
  return Object.assign(new AdminOrderQueryDto(), params);
}

const to = (status: (typeof ADMIN_TARGET_STATUSES)[number]): UpdateOrderStatusDto =>
  Object.assign(new UpdateOrderStatusDto(), { status });

/** Đường đi hợp lệ tới từng trạng thái (theo phương thức thanh toán), dùng để seed. */
const PATHS: Record<OrderStatus, { method: 'cod' | 'banking'; path: string[] }> = {
  pending_payment: { method: 'banking', path: [] },
  pending_confirmation: { method: 'cod', path: [] },
  confirmed: { method: 'cod', path: ['confirmed'] },
  shipping: { method: 'cod', path: ['confirmed', 'shipping'] },
  delivery_refused: { method: 'cod', path: ['confirmed', 'shipping', 'delivery_refused'] },
  delivered: { method: 'cod', path: ['confirmed', 'shipping', 'delivered'] },
  completed: { method: 'cod', path: ['confirmed', 'shipping', 'delivered', 'completed'] },
  cancelled: { method: 'banking', path: ['cancelled'] },
  returned: { method: 'cod', path: ['confirmed', 'shipping', 'delivered', 'returned'] },
};

/** Chạy trên Postgres cục bộ (xem testing/test-db.ts); bỏ qua nếu không đặt ADMIN_TEST_DATABASE_URL. */
describe.skipIf(!hasTestDb)('AdminOrdersService on local Postgres', () => {
  let ds: DataSource;
  let service: AdminOrdersService;
  let adminId: string;
  let memberId: string;
  let bookId: string;
  const send = vi.fn(async () => {});

  beforeAll(async () => {
    ds = await openTestDb();
    service = new AdminOrdersService(ds.getRepository(Order), ds, { send } as unknown as MailService);
  }, 30000);

  afterAll(async () => {
    await ds?.destroy();
  });

  beforeEach(async () => {
    await resetDb(ds);
    send.mockClear();
    adminId = await seed.user(ds, 'Admin', 'admin@test.local');
    memberId = await seed.user(ds, 'Trần Thị Bình', 'binh@test.local');
    bookId = await seed.book(ds, { title: 'Sách', stock: 50 });
  });

  const codes = async (params: Partial<AdminOrderQueryDto>) =>
    (await service.list(query(params))).items.map((o) => o.code).sort();

  const payment = async (orderId: string) =>
    ((await ds.query('select status, paid_at from payments where order_id = $1', [orderId])) as {
      status: string;
      paid_at: Date | null;
    }[])[0];

  const soldCount = async () =>
    ((await ds.query('select sold_count from books where id = $1', [bookId])) as { sold_count: number }[])[0]
      .sold_count;

  describe('list and status counts', () => {
    it('counts and filters all 9 statuses', async () => {
      for (const status of Object.values(OrderStatus)) {
        const { method, path } = PATHS[status];
        await seed.order(ds, { bookId, userId: memberId, method, path });
      }
      const { counts, total } = await service.statusCounts();
      expect(total).toBe(9);
      expect(counts).toEqual(Object.fromEntries(Object.values(OrderStatus).map((s) => [s, 1])));
      for (const status of Object.values(OrderStatus)) {
        const page = await service.list(query({ status }));
        expect(page.items.map((o) => o.status)).toEqual([status]);
      }
    });

    it('searches code, recipient, phone, account name, account email and guest email', async () => {
      const member = await seed.order(ds, { bookId, userId: memberId, recipient: 'Người Nhận Hộ', phone: '0911222333' });
      const guest = await seed.order(ds, { bookId, guestEmail: 'vanglai@test.local', recipient: 'Lê Văn Cường' });

      expect(await codes({ q: member.code })).toEqual([member.code]);
      expect(await codes({ q: 'nguoi nhan ho' })).toEqual([member.code]);
      expect(await codes({ q: '911222' })).toEqual([member.code]);
      expect(await codes({ q: 'thi binh' })).toEqual([member.code]);
      expect(await codes({ q: 'binh@test' })).toEqual([member.code]);
      expect(await codes({ q: 'vanglai' })).toEqual([guest.code]);
      expect(await codes({ q: '%' })).toEqual([]);
    });

    it('filters by payment method and by each date bound on its own (Vietnam time)', async () => {
      const old = await seed.order(ds, { bookId, userId: memberId, createdAt: '2025-01-10T12:00:00+07:00' });
      // 00:30 giờ VN ngày 02/03 vẫn là ngày 01/03 theo UTC.
      const edge = await seed.order(ds, { bookId, userId: memberId, createdAt: '2026-03-02T00:30:00+07:00' });
      const bank = await seed.order(ds, { bookId, userId: memberId, method: 'banking', createdAt: '2026-04-01T09:00:00+07:00' });

      expect(await codes({ from: '2026-03-02' })).toEqual([edge.code, bank.code].sort());
      expect(await codes({ to: '2026-03-01' })).toEqual([old.code]);
      expect(await codes({ from: '2026-03-02', to: '2026-03-02' })).toEqual([edge.code]);
      expect(await codes({ paymentMethod: PaymentMethod.Banking })).toEqual([bank.code]);
    });

    it('sorts by total and paginates', async () => {
      for (const price of [200000, 100000, 300000]) await seed.order(ds, { bookId, userId: memberId, price });
      const page = await service.list(query({ sort: 'total_desc', limit: 2, page: 1 }));
      expect(page.items.map((o) => o.totalAmount)).toEqual([330000, 230000]);
      expect(page.meta).toMatchObject({ total: 3, totalPages: 2 });
    });
  });

  describe('updateStatus', () => {
    it('walks a COD order through the flow and reports the previous status each step', async () => {
      const { id } = await seed.order(ds, { bookId, userId: memberId, quantity: 3 });
      const steps = [
        ['confirmed', 'pending_confirmation'],
        ['shipping', 'confirmed'],
        ['delivered', 'shipping'],
        ['completed', 'delivered'],
      ] as const;
      for (const [target, previous] of steps) {
        const result = await service.updateStatus(id, to(target as never), adminId);
        expect(result.previousStatus).toBe(previous);
        expect(result.order.status).toBe(target);
      }
      expect(await payment(id)).toMatchObject({ status: 'success', paid_at: expect.any(Date) });
      expect(await soldCount()).toBe(3);
      expect(await service.history(id)).toHaveLength(4);
      expect(send).toHaveBeenCalledTimes(4);
    });

    it('records a refused delivery without touching payment or sold count', async () => {
      const { id } = await seed.order(ds, { bookId, userId: memberId, path: ['confirmed', 'shipping'] });
      const result = await service.updateStatus(id, to(OrderStatus.DeliveryRefused as never), adminId);
      expect(result.order.status).toBe('delivery_refused');
      expect(await payment(id)).toMatchObject({ status: 'pending' });
      expect(await soldCount()).toBe(0);
    });

    it('completes a guest order as soon as it is delivered', async () => {
      const { id } = await seed.order(ds, { bookId, path: [] });
      await ds.query(
        `update payments set status = 'success', paid_at = now(), webhook_received_at = now(),
                gateway_transaction_id = 'tx-1' where order_id = $1`,
        [id],
      );
      await ds.query(`update orders set status = 'confirmed' where id = $1`, [id]);
      await ds.query(`update orders set status = 'shipping' where id = $1`, [id]);

      const result = await service.updateStatus(id, to(OrderStatus.Delivered as never), adminId);
      expect(result).toMatchObject({ previousStatus: 'shipping', order: { status: 'completed' } });
    });

    it('rejects every transition that is not in dbV2 table 3.1', async () => {
      const allowed: Partial<Record<OrderStatus, string[]>> = {
        pending_confirmation: ['confirmed'],
        confirmed: ['shipping'],
        shipping: ['delivered', 'delivery_refused'],
        delivered: ['completed'],
      };
      for (const status of Object.values(OrderStatus)) {
        const { method, path } = PATHS[status];
        const { id } = await seed.order(ds, { bookId, userId: memberId, method, path });
        for (const target of ADMIN_TARGET_STATUSES) {
          if (allowed[status]?.includes(target)) continue;
          await expect(service.updateStatus(id, to(target), adminId)).rejects.toMatchObject({ status: 422 });
        }
        expect((await service.detail(id)).status).toBe(status);
      }
    });

    it('refuses to complete an order with an open return request', async () => {
      const { id } = await seed.order(ds, { bookId, userId: memberId, path: ['confirmed', 'shipping', 'delivered'] });
      await ds.query(
        `insert into return_requests(order_id, user_id, reason, seal_confirmed) values ($1, $2, 'Lỗi', true)`,
        [id, memberId],
      );
      await expect(service.updateStatus(id, to(OrderStatus.Completed as never), adminId)).rejects.toMatchObject({
        status: 422,
      });
    });
  });
});
