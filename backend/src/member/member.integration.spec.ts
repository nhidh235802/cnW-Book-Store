import 'reflect-metadata';
import { randomUUID } from 'node:crypto';
import { ConfigService } from '@nestjs/config';
import { DataSource, type QueryRunner } from 'typeorm';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import {
  ALL_ENTITIES,
  ComplaintType,
  Order,
  OrderStatus,
  ReturnRequest,
  ReturnStatus,
} from '../entities';
import type { SettingsService } from '../settings/settings.service';
import type { StorageService } from '../storage/storage.service';
import type { MailService } from '../mail/mail.service';
import { AdminReturnsService } from '../admin/returns/admin-returns.service';
import { AdminOrdersService } from '../admin/orders/admin-orders.service';
import { MemberAccountService } from './member-account.service';
import { MemberContentService } from './member-content.service';
import { MemberOrdersService } from './member-orders.service';
import { MemberReturnsService } from './member-returns.service';
import { createValidationPipe } from '../common/pipes/validation.pipe';
import {
  MemberOrdersQueryDto,
  MemberPageDto,
  ProfileUpdateDto,
  TransactionsQueryDto,
} from './member.dto';

describe.skipIf(process.env.MEMBER_DB_TEST !== '1')(
  'Member PostgreSQL temporary tables (rollback only)',
  () => {
    let db: DataSource,
      r: QueryRunner,
      accounts: MemberAccountService,
      content: MemberContentService,
      orders: MemberOrdersService,
      returns: MemberReturnsService,
      adminReturns: AdminReturnsService;
    const member = randomUUID(),
      other = randomUUID(),
      book = randomUUID();
    const storage = {
      assertOwnedImages: vi.fn(async () => {}),
      availableEvidenceUrls: vi.fn(async (p: string[]) => ({
        urls: p ?? [],
        missing: 0,
      })),
    } as unknown as StorageService;
    const mail = { send: vi.fn(async () => ({})) } as unknown as MailService;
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
        'users',
        'addresses',
        'user_bank_accounts',
        'books',
        'favorites',
        'reviews',
        'complaints',
        'orders',
        'order_items',
        'order_status_history',
        'payments',
        'return_requests',
        'stock_movements',
      ]) {
        await r.query(
          `CREATE TEMP TABLE ${table} (LIKE public.${table} INCLUDING ALL) ON COMMIT DROP`,
        );
      }
      await r.query('create temp sequence member_order_code');
      await r.query('create temp sequence member_complaint_code');
      await r.query(
        "alter table pg_temp.orders alter column code set default ('DH261115'||lpad(nextval('pg_temp.member_order_code')::text,6,'0'))",
      );
      await r.query(
        "alter table pg_temp.complaints alter column code set default ('KN261115'||lpad(nextval('pg_temp.member_complaint_code')::text,6,'0'))",
      );
      for (const [table, event, fn] of [
        ['orders', 'before insert', 'init_order_status'],
        ['orders', 'before update of status', 'guard_order_status_transition'],
        ['return_requests', 'before insert', 'guard_return_request_insert'],
        ['return_requests', 'before update', 'guard_return_request_transition'],
        ['reviews', 'after insert or update or delete', 'refresh_book_rating'],
        ['favorites', 'after insert or delete', 'sync_favorite_count'],
      ])
        await r.query(
          `create trigger member_${fn} ${event} on pg_temp.${table} for each row ${fn === 'guard_order_status_transition' ? 'when (old.status is distinct from new.status)' : ''} execute function public.${fn}()`,
        );
      await r.query(
        "insert into pg_temp.users(id,email,password_hash,full_name,status) values ($1,'member-test@example.com','test','Member','active'),($2,'other-test@example.com','test','Other','active')",
        [member, other],
      );
      await r.query(
        "insert into pg_temp.books(id,title,slug,price,stock) values($1,'Member test','member-test',100000,10)",
        [book],
      );
      const scope = {
        getRepository: r.manager.getRepository.bind(r.manager),
        transaction: r.manager.transaction.bind(r.manager),
        query: r.manager.query.bind(r.manager),
      } as unknown as DataSource;
      const settings = { returnWindowDays: async () => 7 } as SettingsService;
      accounts = new MemberAccountService(scope, storage);
      content = new MemberContentService(scope, storage);
      orders = new MemberOrdersService(
        scope,
        settings,
        mail,
        new ConfigService(),
      );
      returns = new MemberReturnsService(scope, settings, storage, accounts);
      adminReturns = new AdminReturnsService(
        r.manager.getRepository(ReturnRequest),
        scope,
        mail,
        storage,
      );
    }, 30000);
    afterAll(async () => {
      if (r?.isTransactionActive) await r.rollbackTransaction();
      if (r && !r.isReleased) await r.release();
      if (db?.isInitialized) await db.destroy();
    });
    async function delivered() {
      const id = randomUUID();
      const [o] = await r.query(
        "insert into pg_temp.orders(id,user_id,payment_method,idempotency_key,recipient_name,recipient_phone,ship_address_line,subtotal,discount_amount,shipping_fee,total_amount,coupon_id,coupon_code) values($1,$2,'cod',$3,'Member','0912345678','HN',100000,10000,30000,120000,$4,'TEST') returning code",
        [id, member, randomUUID(), randomUUID()],
      );
      await r.query(
        "insert into pg_temp.order_items(order_id,book_id,title_snapshot,unit_price,quantity,line_total) values($1,$2,'Book',100000,1,100000)",
        [id, book],
      );
      await r.query(
        "insert into pg_temp.payments(order_id,method,amount,status,paid_at) values($1,'cod',120000,'success',now())",
        [id],
      );
      for (const status of ['confirmed', 'shipping', 'delivered'])
        await r.query('update pg_temp.orders set status=$1 where id=$2', [
          status,
          id,
        ]);
      await r.query(
        'update pg_temp.orders set delivered_at=now() where id=$1',
        [id],
      );
      return { id, code: o.code };
    }
    it('profile, address ownership/default reassignment and maximum count', async () => {
      expect(
        await accounts.updateProfile(member, { fullName: 'Updated' }),
      ).toMatchObject({ fullName: 'Updated' });
      await expect(
        accounts.updateProfile(member, { birthDate: '2999-01-01' }),
      ).rejects.toMatchObject({ status: 422 });
      const dto = {
        recipientName: 'Member',
        phone: '0912345678',
        addressLine: 'HN',
      };
      const a = await accounts.writeAddress(member, dto);
      expect(a.isDefault).toBe(true);
      const b = await accounts.writeAddress(member, {
        ...dto,
        isDefault: true,
      });
      expect(
        (await accounts.addresses(member))
          .filter((a) => a.isDefault)
          .map((a) => a.id),
      ).toEqual([b.id]);
      await expect(
        accounts.writeAddress(other, { label: 'Stolen' }, a.id),
      ).rejects.toMatchObject({ status: 404 });
      await accounts.deleteAddress(member, b.id);
      expect((await accounts.addresses(member))[0].isDefault).toBe(true);
      for (let i = 0; i < 9; i++) await accounts.writeAddress(member, dto);
      await expect(accounts.writeAddress(member, dto)).rejects.toMatchObject({
        status: 409,
      });
    }, 30000);
    it('profile: a partial update leaves the other fields alone, in the reply too', async () => {
      // Through the real pipe: its DTO instance carries every field, unsent ones as undefined.
      const patch = (body: object) =>
        createValidationPipe().transform(body, {
          type: 'body',
          metatype: ProfileUpdateDto,
        }) as Promise<ProfileUpdateDto>;
      const full = {
        fullName: 'Full',
        phone: '0901234567',
        avatarUrl: 'https://example.com/a.webp',
        birthDate: '2000-01-02',
      };
      await accounts.updateProfile(member, await patch(full));
      expect(
        await accounts.updateProfile(
          member,
          await patch({ phone: '0907654321' }),
        ),
      ).toMatchObject({ ...full, phone: '0907654321' });
      await expect(
        accounts.updateProfile(member, await patch({})),
      ).rejects.toMatchObject({ status: 422 });
      expect(
        await accounts.updateProfile(member, await patch({ avatarUrl: null })),
      ).toMatchObject({ avatarUrl: null, birthDate: '2000-01-02' });
    }, 30000);
    it('favorites are idempotent and reviews do not require a purchase', async () => {
      await content.favorite(member, book, true);
      await content.favorite(member, book, true);
      expect(
        (await content.favorites(member, new MemberPageDto())).meta.total,
      ).toBe(1);
      await content.favorite(member, book, false);
      await content.favorite(member, book, false);
      const review = await content.createReview(member, book, { rating: 5 });
      expect(review).toMatchObject({
        status: 'pending',
        isVerifiedPurchase: false,
      });
      await expect(content.review(other, review.id)).rejects.toMatchObject({
        status: 404,
      });
      await expect(
        content.createReview(member, book, { rating: 4 }),
      ).rejects.toMatchObject({ status: 409 });
    }, 30000);
    it('complaint ownership and order detail/list/complete', async () => {
      const o = await delivered();
      await expect(
        content.createComplaint(other, {
          orderId: o.id,
          type: ComplaintType.Order,
          subject: 'Problem',
          content: 'Issue',
        }),
      ).rejects.toMatchObject({ status: 404 });
      const c = await content.createComplaint(member, {
        orderId: o.id,
        type: ComplaintType.Order,
        subject: 'Problem',
        content: 'Issue',
      });
      expect(c.code).toMatch(/^KN/);
      await expect(content.complaint(other, c.id)).rejects.toMatchObject({
        status: 404,
      });
      await expect(orders.detail(other, o.code)).rejects.toMatchObject({
        status: 404,
      });
      expect(
        (await orders.list(member, new MemberOrdersQueryDto())).meta.total,
      ).toBeGreaterThan(0);
      expect(await orders.complete(member, o.code)).toMatchObject({
        status: OrderStatus.Completed,
        canRequestReturn: false,
      });
      await orders.complete(member, o.code);
      const [count] = await r.query(
        'select count(*)::int n from pg_temp.order_status_history where order_id=$1',
        [o.id],
      );
      expect(count.n).toBe(1);
    }, 30000);
    it('does not record a second admin transition after a competing member completion', async () => {
      const o = await delivered();
      const repo = r.manager.getRepository(Order);
      const stale = await repo.findOneOrFail({
        where: { id: o.id },
        relations: { user: true },
      });
      await orders.complete(member, o.code);
      const scope = {
        transaction: r.manager.transaction.bind(r.manager),
      } as unknown as DataSource;
      const admin = new AdminOrdersService(repo, scope, mail);
      // Simulate the initial read having happened before the member committed.
      const spy = vi.spyOn(repo, 'findOne').mockResolvedValueOnce(stale);
      try {
        await expect(
          admin.updateStatus(o.id, { status: OrderStatus.Completed }, other),
        ).rejects.toMatchObject({ status: 422 });
      } finally {
        spy.mockRestore();
      }
      const [count] = await r.query(
        'select count(*)::int n from pg_temp.order_status_history where order_id=$1',
        [o.id],
      );
      expect(count.n).toBe(1);
    }, 30000);
    it('return approval, refund snapshot and retries update payment exactly once without refunding shipping', async () => {
      const o = await delivered();
      const req = await returns.create(member, {
        orderId: o.id,
        reason: 'Lỗi',
        sealConfirmed: true,
        imageUrls: ['evidence'],
      });
      await expect(orders.complete(member, o.code)).rejects.toMatchObject({
        status: 409,
      });
      await expect(
        returns.create(member, {
          orderId: o.id,
          reason: 'Again',
          sealConfirmed: true,
          imageUrls: ['evidence'],
        }),
      ).rejects.toMatchObject({ status: 409 });
      const form = {
        bankName: 'Test Bank',
        bankAccountNumber: '00123',
        bankAccountName: 'Member',
        saveAsDefault: true,
      };
      await expect(returns.refund(member, req.id, form)).rejects.toMatchObject({
        status: 409,
      });
      await adminReturns.decide(req.id, { decision: 'approve' }, other);
      await expect(returns.refund(other, req.id, form)).rejects.toMatchObject({
        status: 404,
      });
      const result = await returns.refund(member, req.id, form);
      expect(result).toMatchObject({
        status: ReturnStatus.Completed,
        refundAmount: 90000,
        bankAccountNumber: '00123',
      });
      expect(await returns.refund(member, req.id, form)).toMatchObject({
        refundTransferredAt: result.refundTransferredAt,
      });
      await expect(
        returns.refund(member, req.id, { ...form, bankAccountNumber: '456' }),
      ).rejects.toMatchObject({ status: 409 });
      const banks = await accounts.banks(member);
      expect(banks).toHaveLength(1);
      expect(banks[0].isDefault).toBe(true);
      await accounts.deleteBank(member, banks[0].id);
      expect(await returns.detail(member, req.id)).toMatchObject({
        bankAccountNumber: '00123',
      });
      const tx = await orders.transactions(member, new TransactionsQueryDto());
      expect(tx.items).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ kind: 'refund', amount: 90000 }),
          expect.objectContaining({
            kind: 'payment',
            status: 'refunded',
            amount: 120000,
          }),
        ]),
      );
      expect(
        (await orders.transactions(other, new TransactionsQueryDto())).meta
          .total,
      ).toBe(0);
    }, 30000);
    it('rejects expired returns; rejected request cannot be resubmitted but permits completion', async () => {
      const expired = await delivered();
      await r.query(
        "update pg_temp.orders set delivered_at=now()-interval '8 days' where id=$1",
        [expired.id],
      );
      await expect(
        returns.create(member, {
          orderId: expired.id,
          reason: 'Late',
          sealConfirmed: true,
          imageUrls: ['evidence'],
        }),
      ).rejects.toMatchObject({ status: 409 });
      const o = await delivered();
      const req = await returns.create(member, {
        orderId: o.id,
        reason: 'Issue',
        sealConfirmed: true,
        imageUrls: ['evidence'],
      });
      await adminReturns.decide(
        req.id,
        { decision: 'reject', adminNote: 'Không đủ điều kiện' },
        other,
      );
      await expect(
        returns.create(member, {
          orderId: o.id,
          reason: 'Again',
          sealConfirmed: true,
          imageUrls: ['evidence'],
        }),
      ).rejects.toMatchObject({ status: 409 });
      expect(await orders.complete(member, o.code)).toMatchObject({
        status: 'completed',
      });
    }, 30000);
  },
);
