import 'reflect-metadata';
import { randomUUID } from 'node:crypto';
import { ConfigService } from '@nestjs/config';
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
import type { CartService } from '../cart/cart.service';
import { CheckoutService } from '../checkout/checkout.service';
import { OrderStatus, PaymentMethod, WebhookResult } from '../entities';
import type { MailService } from '../mail/mail.service';
import { PLACEHOLDER_QR_URL } from './payments.config';
import { PaymentsController } from './payments.controller';
import { classifyTransfer, PaymentsService } from './payments.service';

describe('classifyTransfer (dbV2 §3.2)', () => {
  const order = (status: OrderStatus, expired = false) => ({
    status,
    expired,
    total: 100,
  });

  it.each([
    ['no order', undefined, 100, WebhookResult.Unmatched],
    [
      'exact amount',
      order(OrderStatus.PendingPayment),
      100,
      WebhookResult.Matched,
    ],
    [
      'more money',
      order(OrderStatus.PendingPayment),
      101,
      WebhookResult.Overpaid,
    ],
    [
      'less money',
      order(OrderStatus.PendingPayment),
      99,
      WebhookResult.Underpaid,
    ],
    [
      'after expiry',
      order(OrderStatus.PendingPayment, true),
      100,
      WebhookResult.Late,
    ],
    ['cancelled', order(OrderStatus.Cancelled), 100, WebhookResult.Late],
    [
      'already paid',
      order(OrderStatus.Confirmed, true),
      100,
      WebhookResult.Overpaid,
    ],
  ])('%s', (_, o, amount, expected) => {
    expect(classifyTransfer(o, amount)).toBe(expected);
  });
});

/** Chạy trên Postgres cục bộ (xem testing/test-db.ts); bỏ qua nếu không đặt ADMIN_TEST_DATABASE_URL. */
describe.skipIf(!hasTestDb)('Payment simulator on local Postgres', () => {
  let ds: DataSource;
  let payments: PaymentsService;
  let checkout: CheckoutService;
  let controller: PaymentsController;
  let memberId: string;
  let bookId: string;
  const send = vi.fn(async () => ({ jobId: 'test' }));
  const env: Record<string, string> = {
    JWT_ACCESS_SECRET: 'test',
    PAYMENTS_SIMULATOR: 'true',
  };
  const config = {
    get: (key: string) => env[key],
    getOrThrow: (key: string) => env[key],
  } as unknown as ConfigService;

  beforeAll(async () => {
    ds = await openTestDb();
    const mail = { send } as unknown as MailService;
    checkout = new CheckoutService(ds, {} as CartService, config, mail);
    payments = new PaymentsService(ds, mail);
    controller = new PaymentsController(payments, checkout, config);
  }, 30000);

  afterAll(async () => {
    await ds?.destroy();
  });

  beforeEach(async () => {
    await resetDb(ds);
    env.PAYMENTS_SIMULATOR = 'true';
    memberId = await seed.user(ds, 'Member', 'member@test.local');
    bookId = await seed.book(ds, { title: 'Sách', stock: 10, price: 100000 });
    send.mockClear();
  });

  /** Đơn Guest thật qua service đặt hàng (không có SePay → QR giữ chỗ, có trackingToken). */
  const placeGuest = () =>
    checkout.place(undefined, undefined, {
      payment: { method: PaymentMethod.Banking },
      items: [{ bookId, quantity: 1 }],
      contact: { email: 'guest@test.local', phone: '0900000000' },
      shippingAddress: { recipientName: 'Guest', addressLine: 'HN' },
      expectedTotal: 130000,
      idempotencyKey: randomUUID(),
    });

  const memberOrder = () =>
    seed.order(ds, { bookId, userId: memberId, method: 'banking' });
  const member = () => ({ id: memberId }) as never;
  const pay = (code: string) =>
    controller.simulate(member(), code, { outcome: 'success' });
  const fail = (code: string) =>
    controller.simulate(member(), code, { outcome: 'fail' });

  const state = async (orderId: string) => {
    const [row] = await ds.query(
      `select o.status, o.paid_at as "orderPaidAt", o.confirmed_at as "confirmedAt", p.status as "paymentStatus",
              p.paid_at as "paidAt", p.webhook_received_at as "receivedAt", p.gateway_transaction_id as "txn", p.expires_at as "expiresAt",
              (select count(*)::int from order_status_history h where h.order_id=o.id and h.to_status='confirmed') as "confirmations",
              (select count(*)::int from payment_webhook_events e where e.order_id=o.id) as "events"
       from orders o join payments p on p.order_id=o.id where o.id=$1`,
      [orderId],
    );
    return row;
  };

  const expire = (orderId: string) =>
    ds.query(
      `update payments set created_at = now() - interval '20 minutes', expires_at = now() - interval '10 minutes' where order_id=$1`,
      [orderId],
    );

  it('guest without SePay config gets the placeholder QR and can pay with the tracking token', async () => {
    const o = await placeGuest();
    expect(o).toMatchObject({
      qrCodeUrl: PLACEHOLDER_QR_URL,
      paymentSimulator: true,
    });
    send.mockClear();

    const paid = await controller.simulate(undefined, o.orderNumber, {
      outcome: 'success',
      token: o.trackingToken,
    });

    expect(paid).toMatchObject({
      status: 'confirmed',
      paymentStatus: 'success',
    });
    const s = await state(o.orderId);
    expect(s).toMatchObject({ confirmations: 1, events: 1 });
    expect(s.txn).toMatch(/^SIM-[0-9a-f-]{36}$/);
    expect(s.paidAt).toBeTruthy();
    expect(s.receivedAt).toBeTruthy();
    expect(s.orderPaidAt).toBeTruthy();
    expect(s.confirmedAt).toBeTruthy();
    const [history] = await ds.query(
      `select from_status, actor_type, actor_id from order_status_history where order_id=$1 and to_status='confirmed'`,
      [o.orderId],
    );
    expect(history).toEqual({
      from_status: 'pending_payment',
      actor_type: 'system',
      actor_id: null,
    });
    expect(send).toHaveBeenCalledExactlyOnceWith(
      'order-status',
      'guest@test.local',
      { orderCode: o.orderNumber, statusLabel: 'Đã xác nhận' },
    );
  });

  it('without the simulator a bank order still needs SePay config and leaves no trace', async () => {
    env.PAYMENTS_SIMULATOR = 'false';
    await expect(placeGuest()).rejects.toMatchObject({ status: 503 });
    expect(await ds.query('select count(*)::int as n from orders')).toEqual([
      { n: 0 },
    ]);
  });

  it('fail → retry → pay keeps the QR deadline', async () => {
    const o = await memberOrder();
    const { expiresAt } = await state(o.id);

    expect(await fail(o.code)).toMatchObject({
      status: 'pending_payment',
      paymentStatus: 'failed',
    });
    // Bấm lần nữa không lỗi.
    await fail(o.code);
    expect(await controller.retry(member(), o.code, {})).toMatchObject({
      paymentStatus: 'pending',
    });
    expect((await state(o.id)).expiresAt).toEqual(expiresAt);
    expect(send).not.toHaveBeenCalled();

    expect(await pay(o.code)).toMatchObject({
      status: 'confirmed',
      paymentStatus: 'success',
    });
    expect(send).toHaveBeenCalledTimes(1);
  });

  it('paying twice changes nothing and sends one email', async () => {
    const o = await memberOrder();
    await pay(o.code);
    const first = await state(o.id);
    expect(await pay(o.code)).toMatchObject({ status: 'confirmed' });
    expect(await state(o.id)).toEqual(first);
    expect(send).toHaveBeenCalledTimes(1);
    await expect(controller.retry(member(), o.code, {})).rejects.toMatchObject({
      status: 409,
    });
    await expect(fail(o.code)).rejects.toMatchObject({ status: 409 });
  });

  it('two Pay clicks at the same moment confirm the order once', async () => {
    const o = await memberOrder();
    await Promise.all([pay(o.code), pay(o.code)]);
    expect(await state(o.id)).toMatchObject({
      status: 'confirmed',
      confirmations: 1,
    });
    expect(send).toHaveBeenCalledTimes(1);
  });

  it('the same gateway transaction is processed once', async () => {
    const o = await memberOrder();
    const t = {
      gatewayTransactionId: 'TXN-1',
      transferRef: o.code,
      amount: 130000,
      payload: {},
    };
    expect(await payments.applyBankTransaction(t)).toEqual({
      result: 'matched',
      duplicate: false,
      confirmed: true,
    });
    expect(await payments.applyBankTransaction(t)).toMatchObject({
      duplicate: true,
      confirmed: false,
    });
    expect(await state(o.id)).toMatchObject({ confirmations: 1, events: 1 });
    const [event] = await ds.query(
      'select result, receipt_count from payment_webhook_events',
    );
    expect(event).toEqual({ result: 'matched', receipt_count: 2 });
    expect(send).toHaveBeenCalledTimes(1);
  });

  it('records underpaid and unmatched transfers without confirming', async () => {
    const o = await memberOrder();
    expect(
      await payments.applyBankTransaction({
        gatewayTransactionId: 'TXN-LOW',
        transferRef: o.code,
        amount: 1000,
        payload: {},
      }),
    ).toMatchObject({ result: 'underpaid', confirmed: false });
    expect(
      await payments.applyBankTransaction({
        gatewayTransactionId: 'TXN-NONE',
        transferRef: 'DH000000000000',
        amount: 1000,
        payload: {},
      }),
    ).toMatchObject({ result: 'unmatched', confirmed: false });
    expect(await state(o.id)).toMatchObject({
      status: 'pending_payment',
      paymentStatus: 'pending',
      events: 1,
    });
    expect(send).not.toHaveBeenCalled();
  });

  it('a real transfer still counts after a failed attempt', async () => {
    const o = await memberOrder();
    await fail(o.code);
    expect(
      await payments.applyBankTransaction({
        gatewayTransactionId: 'TXN-2',
        transferRef: o.code,
        amount: 200000,
        payload: {},
      }),
    ).toMatchObject({ result: 'overpaid', confirmed: true });
    expect(await state(o.id)).toMatchObject({ paymentStatus: 'success' });
  });

  it('refuses pay, fail and retry once expired, and a late transfer is only recorded', async () => {
    const o = await memberOrder();
    await fail(o.code);
    await expire(o.id);

    await expect(pay(o.code)).rejects.toMatchObject({ status: 409 });
    await expect(fail(o.code)).rejects.toMatchObject({ status: 409 });
    await expect(controller.retry(member(), o.code, {})).rejects.toMatchObject({
      status: 409,
    });
    expect(
      await payments.applyBankTransaction({
        gatewayTransactionId: 'TXN-LATE',
        transferRef: o.code,
        amount: 130000,
        payload: {},
      }),
    ).toMatchObject({ result: 'late', confirmed: false });
    expect(await state(o.id)).toMatchObject({
      status: 'pending_payment',
      paymentStatus: 'failed',
    });
    expect(send).not.toHaveBeenCalled();
  });

  it('hides the order from another member and from a guest without the right token', async () => {
    const own = await memberOrder();
    const guest = await placeGuest();
    const other = await seed.user(ds, 'Other', 'other@test.local');
    const attempts = [
      () =>
        controller.simulate({ id: other } as never, own.code, {
          outcome: 'success',
        }),
      () => controller.simulate(undefined, own.code, { outcome: 'success' }),
      () => controller.retry({ id: other } as never, own.code, {}),
      () =>
        controller.simulate(undefined, guest.orderNumber, {
          outcome: 'success',
        }),
      () =>
        controller.simulate(undefined, guest.orderNumber, {
          outcome: 'success',
          token: `${Date.now() + 60000}.${'0'.repeat(64)}`,
        }),
      () => controller.retry(member(), guest.orderNumber, {}),
    ];
    for (const attempt of attempts)
      await expect(attempt()).rejects.toMatchObject({ status: 404 });
    expect(
      await ds.query('select count(*)::int as n from payment_webhook_events'),
    ).toEqual([{ n: 0 }]);
  });

  it('simulate-payment is a 404 when the simulator is off, retry still works', async () => {
    const o = await memberOrder();
    await fail(o.code);
    env.PAYMENTS_SIMULATOR = '1';
    await expect(pay(o.code)).rejects.toMatchObject({ status: 404 });
    expect(await controller.retry(member(), o.code, {})).toMatchObject({
      paymentStatus: 'pending',
      paymentSimulator: false,
    });
    expect(await state(o.id)).toMatchObject({ events: 0 });
  });

  it('COD orders cannot be paid through these routes', async () => {
    const o = await seed.order(ds, { bookId, userId: memberId, method: 'cod' });
    await expect(pay(o.code)).rejects.toMatchObject({ status: 409 });
    await expect(controller.retry(member(), o.code, {})).rejects.toMatchObject({
      status: 409,
    });
  });
});
