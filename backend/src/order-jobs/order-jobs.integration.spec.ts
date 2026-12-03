import 'reflect-metadata';
import type { DataSource } from 'typeorm';
import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';
import { hasTestDb, openTestDb, resetDb, seed } from '../admin/testing/test-db';
import type { MailService } from '../mail/mail.service';
import { PaymentsService } from '../payments/payments.service';
import type { SettingsService } from '../settings/settings.service';
import { OrderJobsService } from './order-jobs.service';

/** Chạy trên Postgres cục bộ (xem testing/test-db.ts); bỏ qua nếu không đặt ADMIN_TEST_DATABASE_URL. */
describe.skipIf(!hasTestDb)('Order jobs on local Postgres', () => {
  let ds: DataSource;
  let jobs: OrderJobsService;
  let payments: PaymentsService;
  let memberId: string;
  let bookId: string;
  const send = vi.fn(async () => ({ jobId: 'test' }));
  const settings = {
    returnWindowDays: async () => 7,
    refusedRestockDays: async () => 7,
  } as unknown as SettingsService;

  beforeAll(async () => {
    ds = await openTestDb();
    const mail = { send } as unknown as MailService;
    jobs = new OrderJobsService(ds, settings, mail);
    payments = new PaymentsService(ds, mail);
  }, 30000);

  afterAll(async () => {
    await removeMarker();
    await ds?.destroy();
  });

  // resetDb giữ nguyên system_settings nên phải tự xóa mốc.
  const removeMarker = () =>
    ds?.query(
      `delete from system_settings where key = 'order_jobs_enabled_at'`,
    );

  beforeEach(async () => {
    await resetDb(ds);
    await removeMarker();
    send.mockClear();
    memberId = await seed.user(ds, 'Member', 'member@test.local');
    bookId = await seed.book(ds, { title: 'Sách', stock: 10 });
  });

  /** Bật job từ `daysAgo` ngày trước. */
  const enabledSince = (daysAgo: number) =>
    ds.query(
      `insert into system_settings(key, value) values ('order_jobs_enabled_at', to_jsonb(now() - $1::int * interval '1 day'))`,
      [daysAgo],
    );

  const expire = (orderId: string, minutesAgo = 10) =>
    ds.query(
      `update payments set created_at = now() - ($2::int + 10) * interval '1 minute',
              expires_at = now() - $2::int * interval '1 minute' where order_id = $1`,
      [orderId, minutesAgo],
    );

  const backdate = (
    orderId: string,
    column: 'refused_at' | 'delivered_at',
    days: number,
  ) =>
    ds.query(
      `update orders set ${column} = now() - $2::int * interval '1 day' where id = $1`,
      [orderId, days],
    );

  const unpaid = async (
    o: { guest?: boolean; quantity?: number; minutesAgo?: number } = {},
  ) => {
    const order = await seed.order(ds, {
      bookId,
      userId: o.guest ? null : memberId,
      method: 'banking',
      quantity: o.quantity,
    });
    await expire(order.id, o.minutesAgo);
    return order;
  };

  const refused = async (
    method: 'cod' | 'banking',
    daysAgo: number,
    quantity = 1,
  ) => {
    const order = await seed.order(ds, {
      bookId,
      userId: memberId,
      method,
      quantity,
    });
    if (method === 'banking') {
      await ds.query(
        `update payments set status = 'success', paid_at = now(), webhook_received_at = now(), gateway_transaction_id = $2 where order_id = $1`,
        [order.id, `T-${order.code}`],
      );
    }
    for (const status of ['confirmed', 'shipping', 'delivery_refused'])
      await ds.query('update orders set status = $1 where id = $2', [
        status,
        order.id,
      ]);
    await backdate(order.id, 'refused_at', daysAgo);
    return order;
  };

  const delivered = async (daysAgo: number) => {
    const order = await seed.order(ds, {
      bookId,
      userId: memberId,
      method: 'cod',
      path: ['confirmed', 'shipping', 'delivered'],
    });
    await backdate(order.id, 'delivered_at', daysAgo);
    return order;
  };

  const returnRequest = (
    orderId: string,
    status: 'requested' | 'rejected' = 'requested',
    db: Pick<DataSource, 'query'> = ds,
  ) =>
    db
      .query(
        `insert into return_requests(order_id, user_id, reason, seal_confirmed) values ($1, $2, 'Lý do', true) returning id`,
        [orderId, memberId],
      )
      .then(async ([r]: { id: string }[]) => {
        if (status === 'rejected')
          await db.query(
            `update return_requests set status = 'rejected', reviewed_at = now() - interval '1 hour' where id = $1`,
            [r.id],
          );
      });

  const state = async (orderId: string) => {
    const [row] = await ds.query(
      `select o.status, p.status as "payment", o.cancelled_at as "cancelledAt", o.returned_at as "returnedAt", o.completed_at as "completedAt"
       from orders o join payments p on p.order_id = o.id where o.id = $1`,
      [orderId],
    );
    return row;
  };
  const stock = async (id = bookId): Promise<number> =>
    (await ds.query('select stock from books where id = $1', [id]))[0].stock;
  const movements = (orderId: string) =>
    ds.query(
      'select type, quantity, stock_after, ref_type from stock_movements where ref_id = $1 order by id',
      [orderId],
    );
  const history = (orderId: string) =>
    ds.query(
      `select from_status, to_status, actor_type, actor_id from order_status_history where order_id = $1 and actor_type = 'system'`,
      [orderId],
    );

  /** Chạy sweep khi một transaction khác đang giữ khóa đơn; `isBlocked` = sweep đang phải chờ. */
  const sweepAgainstLock = async () => {
    let finished = false;
    const sweeping = jobs.sweep().finally(() => (finished = true));
    await new Promise((resolve) => setTimeout(resolve, 500));
    return { sweeping, isBlocked: !finished };
  };

  describe('S07 expired unpaid bank orders', () => {
    it('cancels, restocks (also a soft-deleted book), expires the payment and emails once', async () => {
      await enabledSince(1);
      const gone = await seed.book(ds, {
        title: 'Đã xóa',
        stock: 0,
        deleted: true,
      });
      const o = await unpaid({ guest: true, quantity: 3 });
      await ds.query(
        `insert into order_items(order_id, book_id, title_snapshot, unit_price, quantity, line_total) values ($1, $2, 'x', 1, 2, 2)`,
        [o.id, gone],
      );

      expect(await jobs.sweep()).toEqual({
        expired: 1,
        refused: 0,
        completed: 0,
      });

      const s = await state(o.id);
      expect(s).toMatchObject({ status: 'cancelled', payment: 'expired' });
      expect(s.cancelledAt).toBeTruthy();
      expect(await stock()).toBe(13);
      expect(await stock(gone)).toBe(2);
      expect(await movements(o.id)).toHaveLength(2);
      expect(await movements(o.id)).toContainEqual({
        type: 'cancel_release',
        quantity: 3,
        stock_after: 13,
        ref_type: 'order',
      });
      expect(await history(o.id)).toEqual([
        {
          from_status: 'pending_payment',
          to_status: 'cancelled',
          actor_type: 'system',
          actor_id: null,
        },
      ]);
      expect(send).toHaveBeenCalledExactlyOnceWith(
        'order-status',
        'guest@test.local',
        { orderCode: o.code, statusLabel: 'Đã hủy' },
      );
    });

    it('also cancels a failed payment, but leaves unexpired and paid orders', async () => {
      const failed = await unpaid();
      await ds.query(
        `update payments set status = 'failed' where order_id = $1`,
        [failed.id],
      );
      const fresh = await seed.order(ds, {
        bookId,
        userId: memberId,
        method: 'banking',
      });
      const paid = await seed.order(ds, {
        bookId,
        userId: memberId,
        method: 'banking',
      });
      await payments.applyBankTransaction({
        gatewayTransactionId: 'T-1',
        transferRef: paid.code,
        amount: 130000,
        payload: {},
      });
      await expire(paid.id);

      expect((await jobs.sweep()).expired).toBe(1);
      expect((await state(failed.id)).status).toBe('cancelled');
      expect((await state(fresh.id)).status).toBe('pending_payment');
      expect((await state(paid.id)).status).toBe('confirmed');
    });

    it('gives the coupon use back exactly once', async () => {
      const [coupon] = await ds.query(
        `insert into coupons(code, discount_type, discount_value, starts_at, ends_at, used_count)
         values ('SAVE', 'fixed', 1000, now() - interval '1 day', now() + interval '1 day', 5) returning id`,
      );
      const o = await unpaid();
      await ds.query(
        `update orders set coupon_id = $1, coupon_code = 'SAVE' where id = $2`,
        [coupon.id, o.id],
      );
      await ds.query(
        'insert into coupon_usages(coupon_id, user_id, order_id, discount_amount) values ($1, $2, $3, 0)',
        [coupon.id, memberId, o.id],
      );

      await jobs.sweep();
      await jobs.sweep();

      const [after] = await ds.query(
        `select c.used_count, cu.released_at from coupons c join coupon_usages cu on cu.coupon_id = c.id`,
      );
      expect(after.used_count).toBe(4);
      expect(after.released_at).toBeTruthy();
    });

    it('never restocks twice, even when two sweeps run at once', async () => {
      const o = await unpaid({ quantity: 2 });
      const [a, b] = await Promise.all([jobs.sweep(), jobs.sweep()]);
      expect(a.expired + b.expired).toBe(1);
      expect((await jobs.sweep()).expired).toBe(0);
      expect(await stock()).toBe(12);
      expect(await movements(o.id)).toHaveLength(1);
    });

    it('skips an order that a payment confirmed while the sweep was waiting for it', async () => {
      const o = await unpaid();
      const payer = ds.createQueryRunner();
      await payer.startTransaction();
      await payer.query('select 1 from orders where id = $1 for update', [
        o.id,
      ]);

      const { sweeping, isBlocked } = await sweepAgainstLock();
      expect(isBlocked).toBe(true);
      await payer.query(
        `update orders set status = 'confirmed' where id = $1`,
        [o.id],
      );
      await payer.commitTransaction();
      await payer.release();

      expect((await sweeping).expired).toBe(0);
      expect((await state(o.id)).status).toBe('confirmed');
      expect(await stock()).toBe(10);
      expect(send).not.toHaveBeenCalled();
    });

    it('a transfer racing with the sweep is recorded as late, never confirming a cancelled order', async () => {
      const o = await unpaid();
      const [, transfer] = await Promise.all([
        jobs.sweep(),
        payments.applyBankTransaction({
          gatewayTransactionId: 'T-RACE',
          transferRef: o.code,
          amount: 130000,
          payload: {},
        }),
      ]);
      expect(transfer).toMatchObject({ result: 'late', confirmed: false });
      expect(await state(o.id)).toMatchObject({
        status: 'cancelled',
        payment: 'expired',
      });
      expect(await stock()).toBe(11);
    });
  });

  describe('S08 refused deliveries', () => {
    it('returns and restocks after the waiting days; COD fails, a paid transfer stays paid', async () => {
      await enabledSince(30);
      const cod = await refused('cod', 8, 2);
      const bank = await refused('banking', 8);
      const recent = await refused('cod', 6);

      expect(await jobs.sweep()).toEqual({
        expired: 0,
        refused: 2,
        completed: 0,
      });

      expect(await state(cod.id)).toMatchObject({
        status: 'returned',
        payment: 'failed',
      });
      expect(await state(bank.id)).toMatchObject({
        status: 'returned',
        payment: 'success',
      });
      expect((await state(cod.id)).returnedAt).toBeTruthy();
      expect((await state(recent.id)).status).toBe('delivery_refused');
      expect(await stock()).toBe(13);
      expect(await movements(cod.id)).toEqual([
        expect.objectContaining({ type: 'refused_return', quantity: 2 }),
      ]);
      expect(send).toHaveBeenCalledTimes(2);

      await jobs.sweep();
      expect(await stock()).toBe(13);
    });
  });

  describe('S09 delivered orders', () => {
    it('completes after the return window unless a return is open', async () => {
      await enabledSince(30);
      const done = await delivered(8);
      const recent = await delivered(6);
      const asked = await delivered(8);
      await returnRequest(asked.id);
      const rejected = await delivered(8);
      await returnRequest(rejected.id, 'rejected');

      expect((await jobs.sweep()).completed).toBe(2);

      expect((await state(done.id)).status).toBe('completed');
      expect((await state(done.id)).completedAt).toBeTruthy();
      expect((await state(rejected.id)).status).toBe('completed');
      expect((await state(recent.id)).status).toBe('delivered');
      expect((await state(asked.id)).status).toBe('delivered');
      expect(await stock()).toBe(10);
      expect(send).toHaveBeenCalledTimes(2);
    });

    it('waits for a return request being written and then leaves the order alone', async () => {
      const o = await delivered(8);
      const member = ds.createQueryRunner();
      await member.startTransaction();
      await member.query('select 1 from orders where id = $1 for update', [
        o.id,
      ]);

      const { sweeping, isBlocked } = await sweepAgainstLock();
      expect(isBlocked).toBe(true);
      await returnRequest(o.id, 'requested', member);
      await member.commitTransaction();
      await member.release();

      expect((await sweeping).completed).toBe(0);
      expect((await state(o.id)).status).toBe('delivered');
    });
  });

  describe('first enable', () => {
    const marker = async () =>
      (
        await ds.query(
          `select value from system_settings where key = 'order_jobs_enabled_at'`,
        )
      )[0]?.value;

    it('writes the marker once and never moves it', async () => {
      expect(await marker()).toBeUndefined();
      const first = await jobs.enabledAt();
      const written = await marker();
      expect(await jobs.enabledAt()).toEqual(first);
      await jobs.sweep();
      expect(await marker()).toBe(written);
    });

    it('processes the backlog silently and emails only what fell due afterwards', async () => {
      // Bật từ 1 ngày trước.
      await enabledSince(1);
      const oldUnpaid = await unpaid({ minutesAgo: 3 * 24 * 60 });
      const newUnpaid = await unpaid({ minutesAgo: 10 });
      const oldRefused = await refused('cod', 10);
      const newDelivered = await delivered(7);
      const oldDelivered = await delivered(20);
      // Hết cửa sổ từ lâu nhưng yêu cầu trả mới bị từ chối 1 giờ trước → đến hạn từ lúc từ chối.
      const lateRejection = await delivered(20);
      await returnRequest(lateRejection.id, 'rejected');

      expect(await jobs.sweep()).toEqual({
        expired: 2,
        refused: 1,
        completed: 3,
      });

      const codes = (
        send.mock.calls as unknown as [string, string, { orderCode: string }][]
      )
        .map((call) => call[2].orderCode)
        .sort();
      expect(codes).toEqual(
        [newUnpaid.code, newDelivered.code, lateRejection.code].sort(),
      );
      expect(codes).not.toContain(oldUnpaid.code);
      expect(codes).not.toContain(oldRefused.code);
      expect(codes).not.toContain(oldDelivered.code);
    });

    it('sends nothing for orders already overdue when first switched on', async () => {
      await unpaid();
      await delivered(8);
      expect(await jobs.sweep()).toMatchObject({ expired: 1, completed: 1 });
      expect(send).not.toHaveBeenCalled();
    });
  });

  it('a mail failure does not stop the sweep', async () => {
    await enabledSince(1);
    await unpaid();
    await unpaid();
    send.mockRejectedValueOnce(new Error('redis down'));
    expect((await jobs.sweep()).expired).toBe(2);
  });
});
