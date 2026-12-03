import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { DataSource } from 'typeorm';
import { Book, Complaint, ComplaintStatus, ContentStatus, Review } from '../../entities';
import type { MailService } from '../../mail/mail.service';
import type { StorageService } from '../../storage/storage.service';
import { AdminComplaintsService } from '../complaints/admin-complaints.service';
import { hasTestDb, openTestDb, resetDb, seed } from '../testing/test-db';
import { AdminReviewQueryDto, BulkReviewActionDto, UpdateReviewStatusDto } from './admin-reviews.dto';
import { AdminReviewsService } from './admin-reviews.service';

const MISSING_ID = '00000000-0000-4000-8000-000000000000';

function query(params: Partial<AdminReviewQueryDto> = {}): AdminReviewQueryDto {
  return Object.assign(new AdminReviewQueryDto(), params);
}

const approve: UpdateReviewStatusDto = { status: ContentStatus.Approved };
const reject = (rejectReason?: string): UpdateReviewStatusDto => ({ status: ContentStatus.Rejected, rejectReason });

/** Chạy trên Postgres cục bộ (xem testing/test-db.ts); bỏ qua nếu không đặt ADMIN_TEST_DATABASE_URL. */
describe.skipIf(!hasTestDb)('Review and complaint moderation on local Postgres', () => {
  let ds: DataSource;
  let service: AdminReviewsService;
  let complaints: AdminComplaintsService;
  let adminId: string;
  let bookId: string;
  const send = vi.fn(async () => {});
  const mail = { send } as unknown as MailService;

  beforeAll(async () => {
    ds = await openTestDb();
    service = new AdminReviewsService(ds.getRepository(Review), mail);
    complaints = new AdminComplaintsService(ds.getRepository(Complaint), mail, {
      availableEvidenceUrls: async () => ({ urls: [], missing: 0 }),
    } as unknown as StorageService);
  }, 30000);

  afterAll(async () => {
    await ds?.destroy();
  });

  beforeEach(async () => {
    await resetDb(ds);
    send.mockClear();
    adminId = await seed.user(ds, 'Quản Trị', 'admin@test.local');
    bookId = await seed.book(ds, { title: 'Mắt biếc' });
  });

  let writers = 0;
  async function review(o: { rating?: number; title?: string; name?: string; book?: string; images?: string[] } = {}) {
    writers += 1;
    const userId = await seed.user(ds, o.name ?? `Người viết ${writers}`, `writer${writers}@test.local`);
    const [row] = (await ds.query(
      `insert into reviews(user_id, book_id, rating, title, image_urls) values ($1, $2, $3, $4, $5) returning id`,
      [userId, o.book ?? bookId, o.rating ?? 4, o.title ?? null, o.images ?? null],
    )) as { id: string }[];
    return row.id;
  }

  const bookRating = async () =>
    ((await ds.query('select rating_count, rating_avg::float as avg from books where id = $1', [bookId])) as {
      rating_count: number;
      avg: number;
    }[])[0];

  it('sorts by rating, filters, and searches title, book, writer name and email', async () => {
    await review({ rating: 2, title: 'Chán quá' });
    await review({ rating: 5, name: 'Đỗ Thị Hạnh' });
    await review({ rating: 4 });

    const ratings = async (sort: string) => (await service.list(query({ sort }))).items.map((r) => r.rating);
    expect(await ratings('rating_desc')).toEqual([5, 4, 2]);
    expect(await ratings('rating_asc')).toEqual([2, 4, 5]);
    expect((await service.list(query({ q: 'chan qua' }))).meta.total).toBe(1);
    expect((await service.list(query({ q: 'thi hanh' }))).meta.total).toBe(1);
    expect((await service.list(query({ q: 'mat biec' }))).meta.total).toBe(3);
    expect((await service.list(query({ q: '@test.local' }))).meta.total).toBe(3);
    expect((await service.list(query({ rating: 5 }))).meta.total).toBe(1);
    expect((await service.list(query({ limit: 2, page: 2, sort: 'rating_desc' }))).items).toHaveLength(1);
  });

  it('approves and rejects, recording the reviewer, images and previous status', async () => {
    const id = await review({ images: ['https://img.test/a.webp'] });

    const approved = await service.setStatus(id, approve, adminId);
    expect(approved).toMatchObject({
      previousStatus: 'pending',
      review: {
        status: 'approved',
        reviewedByName: 'Quản Trị',
        reviewedAt: expect.any(Date),
        imageUrls: ['https://img.test/a.webp'],
      },
    });
    expect(await bookRating()).toEqual({ rating_count: 1, avg: 4 });

    const rejected = await service.setStatus(id, reject('  Spam  '), adminId);
    expect(rejected).toMatchObject({ previousStatus: 'approved', review: { rejectReason: 'Spam' } });
    expect(await bookRating()).toEqual({ rating_count: 0, avg: 0 });
    expect(send).toHaveBeenCalledWith('review-rejected', expect.any(String), {
      bookTitle: 'Mắt biếc',
      reason: 'Spam',
    });
    await expect(service.setStatus(id, reject('lại'), adminId)).rejects.toMatchObject({ status: 422 });
    await expect(service.setStatus(await review(), reject('   '), adminId)).rejects.toMatchObject({ status: 422 });
  });

  it('lets only one of two competing decisions win', async () => {
    const id = await review();
    const results = await Promise.allSettled([
      service.setStatus(id, approve, adminId),
      service.setStatus(id, reject('Không phù hợp'), adminId),
    ]);
    const lost = results.filter((r) => r.status === 'rejected') as PromiseRejectedResult[];
    // Người thua đọc sau khi người thắng commit thì được phép quyết định lại (đổi ý); đọc trước thì phải 409.
    for (const { reason } of lost) expect(reason).toMatchObject({ status: 409 });
    expect(send.mock.calls.length).toBeLessThanOrEqual(1);
  });

  it('rejects the loser with 409 when the status changed after it was read', async () => {
    const id = await review();
    const repo = ds.getRepository(Review);
    const stale = await repo.findOneOrFail({ where: { id }, relations: { book: true, user: true } });
    await service.setStatus(id, approve, adminId);
    const spy = vi.spyOn(repo, 'findOne').mockResolvedValueOnce(stale);
    try {
      await expect(service.setStatus(id, reject('Muộn'), adminId)).rejects.toMatchObject({ status: 409 });
    } finally {
      spy.mockRestore();
    }
    expect((await service.detail(id)).status).toBe('approved');
    expect(send).not.toHaveBeenCalled();
  });

  it('counts both ratings when two reviews of one book are approved at the same time', async () => {
    const [first, second] = [await review({ rating: 5 }), await review({ rating: 3 })];
    // Giao dịch ngoài duyệt review thứ nhất nhưng chưa commit (đang giữ khóa dòng sách).
    const other = ds.createQueryRunner();
    await other.connect();
    try {
      await other.startTransaction();
      await other.query('select id from books where id = $1 for no key update', [bookId]);
      await other.query(`update reviews set status = 'approved' where id = $1`, [first]);
      const pending = service.setStatus(second, approve, adminId);
      await new Promise((resolve) => setTimeout(resolve, 500));
      await other.commitTransaction();
      await pending;
    } finally {
      await other.release();
    }
    expect(await bookRating()).toEqual({ rating_count: 2, avg: 4 });
  });

  it('reports a specific reason per failed id in bulk and requires at least one id', async () => {
    const done = await review();
    await service.setStatus(done, approve, adminId);
    const fresh = await review();

    const result = await service.bulkAction({ action: 'approve', ids: [done, fresh, fresh, MISSING_ID] }, adminId);
    expect(result.succeeded).toBe(1);
    expect(result.failed).toEqual([
      { id: done, reason: 'Đánh giá đã ở trạng thái approved' },
      { id: MISSING_ID, reason: 'Không tìm thấy đánh giá' },
    ]);

    const empty = plainToInstance(BulkReviewActionDto, { action: 'approve', ids: [] });
    expect((await validate(empty)).map((e) => e.property)).toEqual(['ids']);
  });

  it('still lists and moderates reviews of a deleted book', async () => {
    const id = await review();
    await ds.getRepository(Book).softDelete({ id: bookId });

    const page = await service.list(query());
    expect(page.items.map((r) => r.book.title)).toEqual(['Mắt biếc']);
    expect((await service.detail(id)).book.title).toBe('Mắt biếc');
    expect((await service.setStatus(id, reject('Sách ngừng bán'), adminId)).review.status).toBe('rejected');
  });

  it('rejects the second admin on a complaint that changed after it was read', async () => {
    const userId = await seed.user(ds, 'Khách', 'khach@test.local');
    const [{ id }] = (await ds.query(
      `insert into complaints(user_id, type, subject, content)
       values ($1, (enum_range(null::complaint_type))[1], 'Chủ đề', 'Nội dung') returning id`,
      [userId],
    )) as { id: string }[];
    const repo = ds.getRepository(Complaint);
    const stale = await repo.findOneOrFail({ where: { id }, relations: { user: true } });

    const first = await complaints.setStatus(id, { status: ComplaintStatus.InProgress });
    expect(first).toMatchObject({ previousStatus: 'new', complaint: { status: 'in_progress' } });

    const spy = vi.spyOn(repo, 'findOne').mockResolvedValueOnce(stale);
    try {
      await expect(
        complaints.setStatus(id, { status: ComplaintStatus.Rejected, resolutionNote: 'Muộn' }),
      ).rejects.toMatchObject({ status: 409 });
    } finally {
      spy.mockRestore();
    }
    expect((await complaints.detail(id)).status).toBe('in_progress');
    expect(send).not.toHaveBeenCalled();
  });
});
