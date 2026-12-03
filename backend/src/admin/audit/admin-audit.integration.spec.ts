import 'reflect-metadata';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { DataSource } from 'typeorm';
import { AuditLog } from '../../entities';
import { hasTestDb, openTestDb, resetDb } from '../testing/test-db';
import type { AdminAuditLogQueryDto } from './admin-audit.dto';
import { AdminAuditService } from './admin-audit.service';

/** Chạy trên Postgres cục bộ (xem testing/test-db.ts); bỏ qua nếu không đặt ADMIN_TEST_DATABASE_URL. */
describe.skipIf(!hasTestDb)('Audit log list on local Postgres', () => {
  let ds: DataSource;
  let service: AdminAuditService;
  let an: string;
  let binh: string;

  const list = (query: Partial<AdminAuditLogQueryDto> = {}) =>
    service.list({ page: 1, limit: 20, skip: 0, ...query } as AdminAuditLogQueryDto);
  const actions = async (query: Partial<AdminAuditLogQueryDto> = {}) =>
    (await list(query)).items.map((row) => row.action);

  async function admin(fullName: string, email: string, deleted = false) {
    const [row] = (await ds.query(
      `insert into users(email, password_hash, full_name, role, status, deleted_at)
       values ($1, 'x', $2, 'admin', 'active', $3) returning id`,
      [email, fullName, deleted ? new Date() : null],
    )) as { id: string }[];
    return row.id;
  }

  async function entry(adminId: string, action: string, entityType: string, createdAt: string, entityId?: string) {
    await ds.query(
      `insert into audit_logs(admin_id, action, entity_type, entity_id, new_values, created_at)
       values ($1, $2, $3, $4, '{"a":1}', $5)`,
      [adminId, action, entityType, entityId ?? null, createdAt],
    );
  }

  const COUPON_ID = '6f1f4f3a-2b7e-4a8e-9d2b-0c5a7d9e1f20';

  beforeAll(async () => {
    ds = await openTestDb();
    service = new AdminAuditService(ds.getRepository(AuditLog));
  }, 30000);

  afterAll(async () => {
    await ds?.destroy();
  });

  beforeEach(async () => {
    await resetDb(ds);
    an = await admin('Nguyễn Văn An', 'an@test.local');
    binh = await admin('Trần Bình', 'binh@test.local', true);
    await entry(an, 'book.update', 'book', '2026-01-10T05:00:00Z');
    await entry(binh, 'coupon.toggle', 'coupon', '2026-03-10T05:00:00Z', COUPON_ID);
    await entry(an, 'coupon.create', 'coupon', '2026-03-20T05:00:00Z');
  });

  it('keeps the name of an admin whose account was deleted', async () => {
    const row = (await list()).items.find((item) => item.action === 'coupon.toggle');
    expect(row).toMatchObject({ adminId: binh, adminName: 'Trần Bình', adminEmail: 'binh@test.local' });
  });

  it('applies a lone `from` or `to` without adding a 30-day window', async () => {
    expect(await actions({ to: '2026-03-15' })).toEqual(['coupon.toggle', 'book.update']);
    expect(await actions({ from: '2026-01-01' })).toEqual(['coupon.create', 'coupon.toggle', 'book.update']);
    expect(await actions({ from: '2026-03-15' })).toEqual(['coupon.create']);
    expect(await actions({ from: '2026-03-10', to: '2026-03-10' })).toEqual(['coupon.toggle']);
  });

  it('searches admin name or email, action and record id', async () => {
    expect(await actions({ q: 'nguyen van' })).toEqual(['coupon.create', 'book.update']);
    expect(await actions({ q: 'binh@' })).toEqual(['coupon.toggle']);
    expect(await actions({ q: 'coupon.cre' })).toEqual(['coupon.create']);
    expect(await actions({ q: COUPON_ID.slice(0, 8) })).toEqual(['coupon.toggle']);
    expect(await actions({ q: '100%' })).toEqual([]);
    expect((await list({ q: 'coupon', limit: 1 })).meta.total).toBe(2);
  });

  it('filters by entity type and sorts oldest first', async () => {
    expect(await actions({ entityType: 'coupon', sort: 'created_asc' })).toEqual(['coupon.toggle', 'coupon.create']);
  });
});
