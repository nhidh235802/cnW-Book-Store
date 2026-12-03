import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import type { Request } from 'express';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { DataSource } from 'typeorm';
import { hasTestDb, openTestDb, resetDb, seed } from '../admin/testing/test-db';
import type { AuditService } from '../audit/audit.service';
import type { TokenService } from '../auth/token.service';
import type { AuthUser } from '../common/decorators/current-user.decorator';
import { User, UserStatus } from '../entities';
import { AdminCustomersAliasController } from './admin-customers.controller';
import { AdminCustomersService } from './admin-customers.service';
import { AdminCustomerQueryDto, CustomerProfileUpdateDto } from './dto/admin-customers.dto';
import { UpdateUserStatusDto } from './dto/admin-users.dto';
import { UsersService } from './users.service';

function query(params: Partial<AdminCustomerQueryDto> = {}): AdminCustomerQueryDto {
  return Object.assign(new AdminCustomerQueryDto(), params);
}

describe('CustomerProfileUpdateDto', () => {
  const errorsFor = async (body: object) =>
    (await validate(plainToInstance(CustomerProfileUpdateDto, body))).map((e) => e.property);

  it('accepts real phone numbers, with or without +, and null', async () => {
    for (const phone of ['0901234567', '+84901234567', null]) {
      expect(await errorsFor({ fullName: 'An', phone })).toEqual([]);
    }
  });

  it('rejects letters, too short, longer than the column, and a blank name', async () => {
    for (const phone of ['09abc34567', '1234567', '+123456789012345', '\\+84901234567']) {
      expect(await errorsFor({ fullName: 'An', phone })).toEqual(['phone']);
    }
    expect(await errorsFor({ fullName: '   ', phone: null })).toEqual(['fullName']);
  });
});

describe('UpdateUserStatusDto', () => {
  const reasonOf = (reason: unknown) => plainToInstance(UpdateUserStatusDto, { status: 'locked', reason }).reason;

  it('trims the reason and drops a blank one', () => {
    expect(reasonOf('  Spam orders  ')).toBe('Spam orders');
    expect(reasonOf('   ')).toBeUndefined();
    expect(reasonOf(undefined)).toBeUndefined();
  });
});

/** Chạy trên Postgres cục bộ (xem testing/test-db.ts); bỏ qua nếu không đặt ADMIN_TEST_DATABASE_URL. */
describe.skipIf(!hasTestDb)('Admin customers on local Postgres', () => {
  let ds: DataSource;
  let service: AdminCustomersService;
  let controller: AdminCustomersAliasController;
  const log = vi.fn(async () => {});
  const revokeAllForUser = vi.fn(async () => {});
  let adminId: string;
  let bookId: string;

  beforeAll(async () => {
    ds = await openTestDb();
    service = new AdminCustomersService(ds.getRepository(User));
    controller = new AdminCustomersAliasController(
      new UsersService(ds.getRepository(User)),
      { revokeAllForUser } as unknown as TokenService,
      { log } as unknown as AuditService,
      service,
    );
  }, 30000);

  afterAll(async () => {
    await ds?.destroy();
  });

  beforeEach(async () => {
    await resetDb(ds);
    log.mockClear();
    revokeAllForUser.mockClear();
    adminId = await seed.user(ds, 'Admin', 'admin@test.local');
    await ds.query(`update users set role = 'admin' where id = $1`, [adminId]);
    bookId = await seed.book(ds, { title: 'Sách' });
  });

  const DONE = ['confirmed', 'shipping', 'delivered', 'completed'];

  /** An: 2 đơn hoàn tất + 1 đang chờ. Bình: 1 đơn hoàn tất giá cao. Cường: chưa mua. */
  async function seedCustomers() {
    const an = await seed.user(ds, 'Nguyễn Văn An', 'an@test.local');
    const binh = await seed.user(ds, 'Trần Thị Bình', 'binh@test.local');
    const cuong = await seed.user(ds, 'Lê Cường', 'cuong@test.local');
    await ds.query(`update users set phone = '+84911222333', status = 'locked' where id = $1`, [cuong]);
    await seed.order(ds, { bookId, userId: an, price: 100000, path: DONE });
    await seed.order(ds, { bookId, userId: an, price: 100000, path: DONE });
    await seed.order(ds, { bookId, userId: an, price: 900000 });
    await seed.order(ds, { bookId, userId: binh, price: 500000, path: DONE });
    await seed.order(ds, { bookId, guestEmail: 'guest@test.local' });
    return { an, binh, cuong };
  }

  const names = async (params: Partial<AdminCustomerQueryDto>) =>
    (await service.list(query(params))).items.map((c) => c.fullName);

  it('returns purchase figures that match completed orders only, excluding admins and deleted users', async () => {
    const { an } = await seedCustomers();
    const gone = await seed.user(ds, 'Đã Xóa', 'gone@test.local');
    await ds.query('update users set deleted_at = now() where id = $1', [gone]);

    const page = await service.list(query({ sort: 'name_asc' }));
    expect(page.meta.total).toBe(3);
    const byId = new Map(page.items.map((c) => [c.id, c]));
    expect(byId.get(an)).toMatchObject({
      orderCount: 3,
      completedCount: 2,
      totalSpent: 260000,
      lastOrderAt: expect.any(Date),
    });
    expect(page.items.find((c) => c.fullName === 'Lê Cường')).toMatchObject({
      orderCount: 0,
      completedCount: 0,
      totalSpent: 0,
      lastOrderAt: null,
    });
    expect(page.items[0]).not.toHaveProperty('passwordHash');
  });

  it('sorts by spent, orders and name across pages', async () => {
    await seedCustomers();
    expect(await names({ sort: 'spent_desc' })).toEqual(['Trần Thị Bình', 'Nguyễn Văn An', 'Lê Cường']);
    expect(await names({ sort: 'orders_desc' })).toEqual(['Nguyễn Văn An', 'Trần Thị Bình', 'Lê Cường']);
    expect(await names({ sort: 'spent_desc', limit: 2, page: 2 })).toEqual(['Lê Cường']);
    expect((await service.list(query({ limit: 2 }))).meta).toMatchObject({ total: 3, totalPages: 2 });
    await expect(service.list(query({ sort: 'password_asc' }))).rejects.toMatchObject({ status: 422 });
  });

  it('searches name without accents, email and phone, and filters by status', async () => {
    await seedCustomers();
    expect(await names({ keyword: 'thi binh' })).toEqual(['Trần Thị Bình']);
    expect(await names({ keyword: 'an@test' })).toEqual(['Nguyễn Văn An']);
    expect(await names({ keyword: '911222' })).toEqual(['Lê Cường']);
    expect(await names({ keyword: '%' })).toEqual([]);
    expect(await names({ status: UserStatus.Locked })).toEqual(['Lê Cường']);
  });

  it('counts customers by status', async () => {
    await seedCustomers();
    expect(await service.stats()).toEqual({ total: 3, active: 2, unverified: 0, locked: 1 });
  });

  it('saves a phone number and audits the true previous status', async () => {
    const id = await seed.user(ds, 'Chưa Xác Thực', 'new@test.local');
    await ds.query(`update users set status = 'unverified' where id = $1`, [id]);
    const admin = { id: adminId } as AuthUser;
    const req = {} as Request;

    const saved = await controller.update(admin, id, { fullName: 'Tên Mới', phone: '+84901234567' }, req);
    expect(saved).toMatchObject({ fullName: 'Tên Mới', phone: '+84901234567' });

    await controller.status(admin, id, { status: UserStatus.Locked }, req);
    expect(log).toHaveBeenLastCalledWith(
      expect.objectContaining({
        action: 'user.lock',
        oldValues: { status: 'unverified' },
        newValues: { status: 'locked', reason: null },
      }),
    );
    expect(revokeAllForUser).toHaveBeenCalledWith(id);
    await expect(controller.detail(adminId)).rejects.toMatchObject({ status: 404 });
  });

  it('does not undo a lock that lands while the profile is being edited', async () => {
    const id = await seed.user(ds, 'Khách', 'race@test.local');
    const users = new UsersService(ds.getRepository(User));
    const find = users.findById.bind(users);
    // Another admin locks the account right after this edit has read it.
    vi.spyOn(users, 'findById').mockImplementationOnce(async (userId) => {
      const user = await find(userId);
      await ds.query(`update users set status = 'locked' where id = $1`, [userId]);
      return user;
    });
    const editing = new AdminCustomersAliasController(
      users,
      { revokeAllForUser } as unknown as TokenService,
      { log } as unknown as AuditService,
      service,
    );

    await editing.update({ id: adminId } as AuthUser, id, { fullName: 'Tên Mới', phone: null }, {} as Request);
    expect(await controller.detail(id)).toMatchObject({ fullName: 'Tên Mới', status: 'locked' });
  });
});
