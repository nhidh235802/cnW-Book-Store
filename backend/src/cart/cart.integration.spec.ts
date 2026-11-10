import 'reflect-metadata';
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import type Redis from 'ioredis';
import { DataSource, type QueryRunner } from 'typeorm';
import { beforeAll, afterAll, it, expect, describe } from 'vitest';
import { ALL_ENTITIES, PaymentMethod } from '../entities';
import { FakeRedis } from '../auth/fake-redis';
import { CartService } from './cart.service';
import type { SettingsService } from '../settings/settings.service';

describe.skipIf(process.env.CART_DB_TEST !== '1')(
  'Cart trên bảng PostgreSQL tạm, rollback sau test',
  () => {
    let db: DataSource, runner: QueryRunner, service: CartService;
    const user = randomUUID(),
      stranger = randomUUID(),
      bookId = randomUUID();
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
      runner = db.createQueryRunner();
      await runner.startTransaction();
      await runner.query('SET LOCAL search_path TO pg_temp');
      await runner.query("SET LOCAL statement_timeout='10s'");
      await runner.query(
        'CREATE TEMP TABLE users(id uuid primary key) ON COMMIT DROP',
      );
      for (const t of [
        'books',
        'carts',
        'cart_items',
        'coupons',
        'coupon_usages',
      ]) {
        await runner.query(
          'CREATE TEMP TABLE ' +
            t +
            ' (LIKE public.' +
            t +
            ' INCLUDING ALL) ON COMMIT DROP',
        );
      }
      await runner.query(
        'ALTER TABLE pg_temp.cart_items DROP COLUMN IF EXISTS observed_price',
      );
      // search_path chỉ có pg_temp; migration được chạy trên bảng tạm.
      await runner.query(
        readFileSync(
          'supabase/migrations/20261110000001_cart_merge.sql',
          'utf8',
        ).replace(
          'create table cart_merges',
          'create temporary table cart_merges',
        ),
      );
      await runner.query('insert into pg_temp.users values ($1),($2)', [
        user,
        stranger,
      ]);
      await runner.query(
        "insert into pg_temp.books(id,title,slug,price,sale_price,stock) values ($1,'Demo','demo',12000,10000,5)",
        [bookId],
      );
      service = new CartService(
        {
          manager: runner.manager,
          transaction: runner.manager.transaction.bind(runner.manager),
        } as unknown as DataSource,
        new FakeRedis() as unknown as Redis,
        { shippingFee: async () => 30000 } as SettingsService,
      );
    }, 30000);
    afterAll(async () => {
      if (runner?.isTransactionActive) await runner.rollbackTransaction();
      if (runner && !runner.isReleased) await runner.release();
      if (db?.isInitialized) await db.destroy();
    });
    it('giỏ guest, giá mới, chọn dòng, quyền sở hữu, merge giới hạn tồn, retry và promo', async () => {
      expect(
        await service.access(undefined, undefined, { kind: 'read' }),
      ).toEqual({ items: [], selectedSubtotal: 0 });
      const guest = await service.access(undefined, undefined, {
        kind: 'add',
        dto: { bookId, quantity: 4 },
      });
      const token = guest.cartToken!;
      expect(token).toMatch(/^[a-f0-9]{64}$/);
      const member = await service.access(user, undefined, {
        kind: 'add',
        dto: { bookId, quantity: 2 },
      });
      const id = member.items[0].id;
      await expect(
        service.access(stranger, undefined, { kind: 'remove', id }),
      ).rejects.toMatchObject({ status: 404 });
      await expect(
        service.access(user, undefined, {
          kind: 'add',
          dto: { bookId, quantity: 4 },
        }),
      ).rejects.toMatchObject({ status: 409 });
      await runner.query(
        'update pg_temp.books set sale_price=9000 where id=$1',
        [bookId],
      );
      expect(
        (await service.access(user, undefined, { kind: 'read' })).items[0]
          .warning,
      ).toBe('price_changed');
      expect(
        (
          await service.access(user, undefined, {
            kind: 'update',
            id,
            dto: { selected: false },
          })
        ).selectedSubtotal,
      ).toBe(0);
      const key = randomUUID();
      const merged = await service.merge(user, key, token, {});
      expect(merged.items[0]).toMatchObject({ quantity: 5, selected: false });
      expect(merged.adjustments).toEqual([
        { bookId, requested: 4, accepted: 3 },
      ]);
      expect(await service.merge(user, key, token, {})).toEqual(merged);
      await expect(
        service.access(undefined, token, { kind: 'read' }),
      ).rejects.toMatchObject({ status: 410 });
      expect(
        (
          await service.access(user, undefined, {
            kind: 'update',
            id,
            dto: { quantity: 3, selected: true },
          })
        ).selectedSubtotal,
      ).toBe(27000);
      await runner.query(
        "insert into pg_temp.coupons(code,discount_type,discount_value,max_discount,starts_at,ends_at) values ('DEMO','percent',20,4000,now()-interval '1 hour',now()+interval '1 hour')",
      );
      expect(
        await service.promo(user, {
          code: 'demo',
          paymentMethod: PaymentMethod.Cod,
        }),
      ).toEqual({ code: 'DEMO', discountAmount: 4000, newTotal: 53000 });
      expect(
        (await service.access(user, undefined, { kind: 'remove', id })).items,
      ).toEqual([]);
      const local = { items: [{ bookId, quantity: 2 }] },
        localKey = randomUUID();
      const result = await service.merge(user, localKey, undefined, local);
      expect(result.items[0].quantity).toBe(2);
      expect(await service.merge(user, localKey, undefined, local)).toEqual(
        result,
      );
      await expect(
        service.merge(user, localKey, undefined, {
          items: [{ bookId, quantity: 1 }],
        }),
      ).rejects.toMatchObject({ status: 409 });
      expect(
        (await service.access(user, undefined, { kind: 'clear' })).items,
      ).toEqual([]);
    }, 60000);
  },
);
