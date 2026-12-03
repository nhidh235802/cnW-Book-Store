import 'reflect-metadata';
import { NotFoundException } from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { DataSource } from 'typeorm';
import { Coupon, DiscountType } from '../../entities';
import { hasTestDb, openTestDb, resetDb, seed } from '../testing/test-db';
import { AdminCouponQueryDto, SaveCouponDto } from './admin-coupons.dto';
import { AdminCouponsService } from './admin-coupons.service';

const MISSING_ID = '00000000-0000-4000-8000-000000000000';

function query(params: Partial<AdminCouponQueryDto> = {}): AdminCouponQueryDto {
  return Object.assign(new AdminCouponQueryDto(), params);
}

function body(params: Partial<SaveCouponDto> = {}): SaveCouponDto {
  return Object.assign(new SaveCouponDto(), {
    code: 'SALE10',
    discountType: DiscountType.Percent,
    discountValue: 10,
    startsAt: '2020-01-01T00:00:00Z',
    endsAt: '2099-01-01T00:00:00Z',
    ...params,
  });
}

const invalidFields = async (patch: Record<string, unknown>) =>
  (await validate(plainToInstance(SaveCouponDto, { ...body(), ...patch }))).map((e) => e.property);

/** Chạy trên Postgres cục bộ (xem testing/test-db.ts); bỏ qua nếu không đặt ADMIN_TEST_DATABASE_URL. */
describe.skipIf(!hasTestDb)('AdminCouponsService on local Postgres', () => {
  let ds: DataSource;
  let service: AdminCouponsService;
  let adminId: string;

  beforeAll(async () => {
    ds = await openTestDb();
    service = new AdminCouponsService(ds.getRepository(Coupon));
  }, 30000);

  afterAll(async () => {
    await ds?.destroy();
  });

  beforeEach(async () => {
    await resetDb(ds);
    adminId = await seed.user(ds, 'Quản Trị', 'admin@test.local');
  });

  const create = (params: Partial<SaveCouponDto> = {}) => service.create(body(params), adminId);
  const setUsed = (id: string, n: number) => ds.query('update coupons set used_count = $2 where id = $1', [id, n]);
  const codes = async (params: Partial<AdminCouponQueryDto>) =>
    (await service.list(query(params))).items.map((c) => c.code);

  it('searches code and description, filters by state, and sorts by code, updated and usage', async () => {
    const b = await create({ code: 'BBB', description: 'Khuyến mãi hè' });
    await create({ code: 'AAA', startsAt: '2090-01-01T00:00:00Z' });
    const c = await create({ code: 'CCC', isActive: false });
    await setUsed(c, 3);

    expect(await codes({ q: 'bbb' })).toEqual(['BBB']);
    expect(await codes({ q: 'khuyen mai he' })).toEqual(['BBB']);
    expect(await codes({ sort: 'code_asc' })).toEqual(['AAA', 'BBB', 'CCC']);
    expect((await codes({ sort: 'used_desc' }))[0]).toBe('CCC');
    await service.update(b, body({ code: 'BBB', description: 'sửa' }));
    expect((await codes({ sort: 'updated_desc' }))[0]).toBe('BBB');
    expect(await codes({ state: 'scheduled' })).toEqual(['AAA']);
    expect(await codes({ state: 'disabled' })).toEqual(['CCC']);
    expect(await service.stats()).toEqual({ total: 3, active: 1, scheduled: 1, expired: 0, disabled: 1 });
    expect((await service.list(query({ sort: 'code_asc', limit: 2, page: 2 }))).items).toHaveLength(1);
  });

  it('rejects out-of-range numbers, long descriptions and dates that cannot be stored', async () => {
    const tooBig = 1_000_000_001;
    for (const field of ['discountValue', 'maxDiscount', 'minOrderAmount', 'usageLimit', 'perUserLimit']) {
      expect(await invalidFields({ [field]: tooBig })).toEqual([field]);
    }
    expect(await invalidFields({ description: 'x'.repeat(501) })).toEqual(['description']);
    for (const bad of ['2026-W05', '2026-045', '2027-02-31', '2027-02-31T10:00:00+07:00', 'mai']) {
      expect(await invalidFields({ endsAt: bad })).toEqual(['endsAt']);
    }
    for (const good of ['2027-02-28', '2027-02-28T23:59:59+07:00', '2027-02-28T16:59:59.000Z']) {
      expect(await invalidFields({ endsAt: good })).toEqual([]);
    }
  });

  it('returns the previous values on update, toggle and delete', async () => {
    const id = await create({ description: 'cũ' });
    expect(await service.update(id, body({ description: 'mới' }))).toMatchObject({ description: 'cũ' });
    expect(await service.setStatus(id, false)).toEqual({ previousIsActive: true });
    expect(await service.remove(id)).toMatchObject({ code: 'SALE10', isActive: false });
    await expect(service.update(id, body())).rejects.toThrow(NotFoundException);
    await expect(service.setStatus(MISSING_ID, true)).rejects.toThrow(NotFoundException);
  });

  it('protects a used coupon: code and value are fixed, limit cannot drop below usage, no delete', async () => {
    const id = await create({ usageLimit: 10 });
    await setUsed(id, 4);

    await expect(service.update(id, body({ code: 'OTHER' }))).rejects.toMatchObject({ status: 409 });
    await expect(service.update(id, body({ discountValue: 20 }))).rejects.toMatchObject({ status: 409 });
    await expect(service.update(id, body({ usageLimit: 3 }))).rejects.toMatchObject({ status: 422 });
    await expect(service.remove(id)).rejects.toMatchObject({ status: 409 });
    await service.update(id, body({ usageLimit: 4, description: 'vẫn sửa được' }));
    expect(await service.detail(id)).toMatchObject({ usageLimit: 4, usedCount: 4 });
  });

  /** Checkout giữ khóa coupon và tăng lượt nhưng chưa commit; admin sửa đúng lúc đó. */
  async function updateWhileBeingUsed(id: string, dto: SaveCouponDto) {
    const checkout = ds.createQueryRunner();
    await checkout.connect();
    try {
      await checkout.startTransaction();
      await checkout.query('select id from coupons where id = $1 for update', [id]);
      await checkout.query('update coupons set used_count = used_count + 1 where id = $1', [id]);
      const outcome = service.update(id, dto).then(
        () => null,
        (e: unknown) => e,
      );
      await new Promise((resolve) => setTimeout(resolve, 500));
      await checkout.commitTransaction();
      return await outcome;
    } finally {
      await checkout.release();
    }
  }

  it('waits for a checkout that is using the coupon before allowing a code change', async () => {
    const id = await create();
    expect(await updateWhileBeingUsed(id, body({ code: 'RENAMED' }))).toMatchObject({ status: 409 });
    expect(await service.detail(id)).toMatchObject({ code: 'SALE10', usedCount: 1 });
  });

  it('refuses a usage limit that a concurrent checkout has just made too low', async () => {
    const id = await create({ usageLimit: 5 });
    await setUsed(id, 1);
    expect(await updateWhileBeingUsed(id, body({ usageLimit: 1 }))).toMatchObject({ status: 422 });
    expect(await service.detail(id)).toMatchObject({ usageLimit: 5, usedCount: 2 });
  });
});
