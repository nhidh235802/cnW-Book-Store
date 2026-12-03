import 'reflect-metadata';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { DataSource } from 'typeorm';
import { ReturnRequest } from '../../entities';
import type { MailService } from '../../mail/mail.service';
import { StorageService } from '../../storage/storage.service';
import { hasTestDb, openTestDb, resetDb, seed } from '../testing/test-db';
import { AdminReturnQueryDto, ReturnDecisionDto } from './admin-returns.dto';
import { AdminReturnsService } from './admin-returns.service';

const query = (params: Partial<AdminReturnQueryDto> = {}) => Object.assign(new AdminReturnQueryDto(), params);
const decision = (dto: ReturnDecisionDto) => Object.assign(new ReturnDecisionDto(), dto);

/** Chạy trên Postgres cục bộ (xem testing/test-db.ts); bỏ qua nếu không đặt ADMIN_TEST_DATABASE_URL. */
describe.skipIf(!hasTestDb)('AdminReturnsService on local Postgres', () => {
  let ds: DataSource;
  let service: AdminReturnsService;
  let adminId: string;
  let memberId: string;
  let bookId: string;
  const send = vi.fn(async () => {});
  // Ảnh có tên chứa "lost" giả lập tệp đã mất trên Storage; phần ghép kết quả là code thật.
  const storage = Object.assign(Object.create(StorageService.prototype) as StorageService, {
    signedUrl: async (_: string, path: string) => {
      if (path.includes('lost')) throw new Error('not found');
      return `https://signed.test/${path}`;
    },
  });

  beforeAll(async () => {
    ds = await openTestDb();
    service = new AdminReturnsService(
      ds.getRepository(ReturnRequest),
      ds,
      { send } as unknown as MailService,
      storage,
    );
  }, 30000);

  afterAll(async () => {
    await ds?.destroy();
  });

  beforeEach(async () => {
    await resetDb(ds);
    send.mockClear();
    adminId = await seed.user(ds, 'Admin', 'admin@test.local');
    memberId = await seed.user(ds, 'Khách Trả', 'khach@test.local');
    bookId = await seed.book(ds, { title: 'Sách', stock: 5 });
  });

  async function request(images: string[] = ['m/a.webp']) {
    const order = await seed.order(ds, {
      bookId,
      userId: memberId,
      method: 'cod',
      quantity: 2,
      path: ['confirmed', 'shipping', 'delivered'],
    });
    const [row] = (await ds.query(
      `insert into return_requests(order_id, user_id, reason, image_urls, seal_confirmed)
       values ($1, $2, 'Rách bìa', $3, true) returning id`,
      [order.id, memberId, images],
    )) as { id: string }[];
    return { id: row.id, order };
  }

  const stock = async (): Promise<number> =>
    (await ds.query('select stock from books where id = $1', [bookId]))[0].stock;

  it('counts by status and filters by status and order code', async () => {
    expect(await service.stats()).toEqual({ requested: 0, approved: 0, rejected: 0, completed: 0, total: 0 });
    const a = await request();
    const b = await request();
    await service.decide(b.id, decision({ decision: 'reject', adminNote: 'Đã bóc seal' }), adminId);

    expect(await service.stats()).toEqual({ requested: 1, approved: 0, rejected: 1, completed: 0, total: 2 });
    expect((await service.list(query({ status: 'requested' as never }))).items.map((r) => r.id)).toEqual([a.id]);
    expect((await service.list(query({ q: b.order.code }))).items.map((r) => r.id)).toEqual([b.id]);
  });

  it('still lists, shows and approves a request whose customer and book were soft-deleted', async () => {
    const { id, order } = await request();
    await ds.query('update users set deleted_at = now() where id = $1', [memberId]);
    await ds.query('update books set deleted_at = now() where id = $1', [bookId]);

    const [row] = (await service.list(query())).items;
    expect(row.user).toMatchObject({ fullName: 'Khách Trả' });
    expect((await service.detail(id)).items).toHaveLength(1);

    const done = await service.decide(id, decision({ decision: 'approve' }), adminId);

    expect(done).toMatchObject({ status: 'approved', refundAmount: 200000 });
    expect(await stock()).toBe(7);
    expect((await ds.query('select status from orders where id = $1', [order.id]))[0].status).toBe('returned');
    expect(send).toHaveBeenCalledTimes(1);
  });

  it('returns the photos that still exist, counts the lost ones and can still be decided', async () => {
    const { id } = await request(['m/a.webp', 'm/lost.webp']);

    const detail = await service.detail(id);
    expect(detail.imageUrls).toEqual(['https://signed.test/m/a.webp']);
    expect(detail.missingImages).toBe(1);

    await expect(
      service.decide(id, decision({ decision: 'reject', adminNote: 'Thiếu ảnh' }), adminId),
    ).resolves.toMatchObject({ status: 'rejected' });
  });

  it('gives 409 to the second of two competing decisions and restocks once', async () => {
    const { id } = await request();
    const results = await Promise.allSettled([
      service.decide(id, decision({ decision: 'approve' }), adminId),
      service.decide(id, decision({ decision: 'approve' }), adminId),
    ]);

    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    expect(results.find((r) => r.status === 'rejected')).toMatchObject({ reason: { status: 409 } });
    expect(await stock()).toBe(7);
    await expect(
      service.decide(id, decision({ decision: 'reject', adminNote: 'muộn' }), adminId),
    ).rejects.toMatchObject({ status: 409 });
    expect(send).toHaveBeenCalledTimes(1);
  });

  it('refuses approval when the order is no longer delivered, leaving the request open', async () => {
    const { id, order } = await request();
    // Chỉ xảy ra khi dữ liệu bị sửa ngoài luồng: dựng đơn `returned` trong lúc yêu cầu còn mở.
    await ds.query(`update orders set status = 'returned' where id = $1`, [order.id]);

    await expect(service.decide(id, decision({ decision: 'approve' }), adminId)).rejects.toMatchObject({
      status: 409,
    });
    expect((await service.detail(id)).status).toBe('requested');
    expect(await stock()).toBe(5);
  });

  it('requires a reason to reject', async () => {
    const { id } = await request();
    await expect(service.decide(id, decision({ decision: 'reject', adminNote: '  ' }), adminId)).rejects.toMatchObject({
      status: 422,
    });
  });
});
