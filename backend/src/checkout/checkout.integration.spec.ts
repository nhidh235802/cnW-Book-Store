import 'reflect-metadata';
import { randomUUID } from 'node:crypto';
import { ConfigService } from '@nestjs/config';
import type Redis from 'ioredis';
import { DataSource, type QueryRunner } from 'typeorm';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { ALL_ENTITIES, PaymentMethod } from '../entities';
import { CartService } from '../cart/cart.service';
import { FakeRedis } from '../auth/fake-redis';
import type { SettingsService } from '../settings/settings.service';
import type { MailService } from '../mail/mail.service';
import { CheckoutService, paymentWindow } from './checkout.service';
it('QR hết hạn đúng tại expiresAt', () => {
  const end = new Date('2026-11-10T10:10:00Z');
  expect(paymentWindow(end, 'pending', end.getTime() - 1)).toBe(false);
  expect(paymentWindow(end, 'pending', end.getTime())).toBe(true);
  expect(paymentWindow(null, 'pending', end.getTime())).toBe(false);
});
describe.skipIf(process.env.CHECKOUT_DB_TEST !== '1')(
  'Checkout trên bảng tạm PostgreSQL',
  () => {
    let db: DataSource,
      r: QueryRunner,
      orders: CheckoutService,
      carts: CartService;
    const book = randomUUID(),
      member = randomUUID(),
      address = randomUUID();
    beforeAll(async () => {
      (await import('dotenv')).config({ quiet: true });
      db = new DataSource({
        type: 'postgres',
        url: process.env.DATABASE_URL,
        ssl:
          process.env.DATABASE_SSL === 'false'
            ? false
            : { rejectUnauthorized: false },
        entities: ALL_ENTITIES,
        schema: 'pg_temp',
        installExtensions: false,
        synchronize: false,
        extra: { connectionTimeoutMillis: 10000 },
      });
      await db.initialize();
      r = db.createQueryRunner();
      await r.startTransaction();
      await r.query('SET LOCAL search_path TO pg_temp,public,extensions');
      for (const table of [
        'orders',
        'order_items',
        'order_status_history',
        'payments',
        'stock_movements',
        'books',
        'coupons',
        'coupon_usages',
        'addresses',
        'users',
        'carts',
        'cart_items',
        'system_settings',
      ])
        await r.query(
          'CREATE TEMP TABLE ' +
            table +
            ' (LIKE public.' +
            table +
            ' INCLUDING ALL) ON COMMIT DROP',
        );
      await r.query(
        'alter table pg_temp.cart_items add column if not exists observed_price bigint',
      );
      await r.query('create temp table cart_merges(guest_hash text)');
      await r.query('create temp sequence test_order_code');
      await r.query(
        "alter table pg_temp.orders alter column code set default ('DH'||nextval('pg_temp.test_order_code')::text)",
      );
      await r.query(
        'create trigger init before insert on pg_temp.orders for each row execute function public.init_order_status()',
      );
      await r.query(
        "insert into pg_temp.system_settings(key,value) values ('shipping_fee','30000'),('banking_qr_ttl_minutes','10')",
      );
      await r.query(
        "insert into pg_temp.books(id,title,slug,price,stock) values($1,'Demo','demo',10000,5)",
        [book],
      );
      await r.query(
        "insert into pg_temp.users(id,email,password_hash,full_name) values($1,'member@example.com','demo','Member')",
        [member],
      );
      await r.query(
        "insert into pg_temp.addresses(id,user_id,recipient_name,phone,address_line) values($1,$2,'Member','0912345678','HN')",
        [address, member],
      );
      const scope = {
        manager: r.manager,
        transaction: r.manager.transaction.bind(r.manager),
        query: r.manager.query.bind(r.manager),
      } as unknown as DataSource;
      carts = new CartService(
        scope,
        new FakeRedis() as unknown as Redis,
        {} as SettingsService,
      );
      orders = new CheckoutService(
        scope,
        carts,
        new ConfigService({
          JWT_ACCESS_SECRET: 'test',
          SEPAY_ACCOUNT: 'demo',
          SEPAY_BANK: 'demo',
        }),
        {
          send: vi.fn(async () => ({ jobId: 'test' })),
        } as unknown as MailService,
      );
    }, 30000);
    afterAll(async () => {
      if (r?.isTransactionActive) await r.rollbackTransaction();
      if (r && !r.isReleased) await r.release();
      if (db?.isInitialized) await db.destroy();
    });
    it('Guest banking: quote, retry, QR 10 phút, xác nhận và tra cứu', async () => {
      const d = {
        payment: { method: PaymentMethod.Banking },
        items: [{ bookId: book, quantity: 2 }],
        contact: { email: 'buyer@example.com', phone: '0912345678' },
        shippingAddress: { recipientName: 'Buyer', addressLine: 'HN' },
        expectedTotal: 50000,
        idempotencyKey: randomUUID(),
      };
      expect((await orders.quote(undefined, undefined, d)).totalAmount).toBe(
        50000,
      );
      await expect(
        orders.place(undefined, undefined, { ...d, expectedTotal: 45000 }),
      ).rejects.toMatchObject({ status: 409 });
      const o = await orders.place(undefined, undefined, d);
      expect(o).toMatchObject({
        status: 'pending_payment',
        paymentStatus: 'pending',
        qrExpired: false,
        totalAmount: 50000,
        transferRef: o.orderNumber,
      });
      expect(new URL(o.qrCodeUrl).searchParams.get('amount')).toBe('50000');
      expect(
        (
          await r.query(
            'select extract(epoch from expires_at-created_at)::int as seconds from pg_temp.payments where order_id=$1',
            [o.orderId],
          )
        )[0].seconds,
      ).toBe(600);
      expect((await orders.place(undefined, undefined, d)).orderId).toBe(
        o.orderId,
      );
      await expect(
        orders.place(undefined, undefined, { ...d, note: 'different' }),
      ).rejects.toMatchObject({ status: 409 });
      await expect(
        orders.confirmation(undefined, o.orderNumber, 'bad'),
      ).rejects.toMatchObject({ status: 404 });
      expect(
        (await orders.confirmation(undefined, o.orderNumber, o.trackingToken))
          .items[0].unitPrice,
      ).toBe(10000);
      expect(
        (
          await orders.track({
            orderNumber: o.orderNumber,
            email: d.contact.email,
          })
        ).timeline,
      ).toHaveLength(1);
      await expect(
        orders.track({
          orderNumber: o.orderNumber,
          email: 'wrong@example.com',
        }),
      ).rejects.toMatchObject({ status: 404 });
      expect(
        (
          await r.query('select stock from pg_temp.books where id=$1', [book])
        )[0].stock,
      ).toBe(3);
    }, 30000);
    it('giỏ Redis phục hồi nếu dọn giỏ lần đầu lỗi sau commit', async () => {
      const guest = await carts.access(undefined, undefined, {
        kind: 'add',
        dto: { bookId: book, quantity: 1 },
      });
      vi.spyOn(carts, 'finishGuestCheckout').mockRejectedValueOnce(
        new Error('temporary failure'),
      );
      const d = {
        payment: { method: PaymentMethod.Banking },
        contact: { email: 'redis@example.com', phone: '0912345678' },
        shippingAddress: { recipientName: 'Guest', addressLine: 'HN' },
        expectedTotal: 40000,
        idempotencyKey: randomUUID(),
      };
      const o = await orders.place(undefined, guest.cartToken, d);
      expect((await orders.place(undefined, guest.cartToken, d)).orderId).toBe(
        o.orderId,
      );
      expect(
        (await carts.access(undefined, guest.cartToken, { kind: 'read' }))
          .items,
      ).toEqual([]);
    }, 30000);
    it('Member COD chỉ dùng coupon một lần kể cả khi retry sau khi dọn giỏ', async () => {
      await carts.access(member, undefined, {
        kind: 'add',
        dto: { bookId: book, quantity: 1 },
      });
      await r.query(
        "insert into pg_temp.coupons(code,discount_type,discount_value,starts_at,ends_at) values ('DEMO','fixed',2000,now()-interval '1 day',now()+interval '1 day')",
      );
      const d = {
        payment: { method: PaymentMethod.Cod },
        addressId: address,
        couponCode: 'demo',
        expectedTotal: 38000,
        idempotencyKey: randomUUID(),
      };
      const o = await orders.place(member, undefined, d);
      expect(o).toMatchObject({
        status: 'pending_confirmation',
        qrCodeUrl: null,
        expiresAt: null,
        discountAmount: 2000,
      });
      expect((await orders.place(member, undefined, d)).orderId).toBe(
        o.orderId,
      );
      expect(
        (
          await r.query(
            "select used_count from pg_temp.coupons where code='DEMO'",
          )
        )[0].used_count,
      ).toBe(1);
      expect(
        (await carts.access(member, undefined, { kind: 'read' })).items,
      ).toEqual([]);
      await expect(
        orders.confirmation(randomUUID(), o.orderNumber),
      ).rejects.toMatchObject({ status: 404 });
    }, 30000);
  },
);
