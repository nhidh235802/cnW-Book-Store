import 'reflect-metadata';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { DataSource } from 'typeorm';
import { hasTestDb, openTestDb, resetDb, seed } from '../admin/testing/test-db';
import { Author, Book, Category, Favorite, Publisher, Review } from '../entities';
import { MemberContentService } from '../member/member-content.service';
import { MemberReviewsQueryDto } from '../member/member.dto';
import type { StorageService } from '../storage/storage.service';
import { CatalogService } from './catalog.service';
import { ReviewQueryDto } from './dto/catalog-query.dto';

const query = (params: Partial<ReviewQueryDto> = {}) => Object.assign(new ReviewQueryDto(), params);
const mine = (params: Partial<MemberReviewsQueryDto> = {}) => Object.assign(new MemberReviewsQueryDto(), params);

/** Chạy trên Postgres cục bộ (xem testing/test-db.ts); bỏ qua nếu không đặt ADMIN_TEST_DATABASE_URL. */
describe.skipIf(!hasTestDb)('Reviews: shop-wide list and the writer’s own list', () => {
  let ds: DataSource;
  let catalog: CatalogService;
  let member: MemberContentService;
  const storage = { assertOwnedImages: vi.fn(async () => {}) };

  beforeAll(async () => {
    ds = await openTestDb();
    catalog = new CatalogService(
      ds.getRepository(Book),
      ds.getRepository(Category),
      ds.getRepository(Author),
      ds.getRepository(Publisher),
      ds.getRepository(Favorite),
      ds.getRepository(Review),
    );
    member = new MemberContentService(ds, storage as unknown as StorageService);
  }, 30000);

  afterAll(async () => {
    await ds?.destroy();
  });

  beforeEach(async () => {
    await resetDb(ds);
    storage.assertOwnedImages.mockClear();
  });

  let writers = 0;
  async function review(
    bookId: string,
    o: { status?: string; rating?: number; images?: string[]; verified?: boolean; at?: string } = {},
  ) {
    writers += 1;
    const userId = await seed.user(ds, `Người viết ${writers}`, `w${writers}@test.local`);
    const [row] = (await ds.query(
      `insert into reviews(user_id, book_id, rating, status, image_urls, is_verified_purchase, created_at)
       values ($1, $2, $3, $4, $5, $6, $7) returning id`,
      [
        userId,
        bookId,
        o.rating ?? 4,
        o.status ?? 'approved',
        o.images ?? null,
        o.verified ?? false,
        o.at ?? new Date().toISOString(),
      ],
    )) as { id: string }[];
    return row.id;
  }

  it('lists approved reviews of books on sale, newest first, with the book', async () => {
    const open = await seed.book(ds, { title: 'Đang bán' });
    const hidden = await seed.book(ds, { title: 'Ẩn', status: 'hidden' });
    const deleted = await seed.book(ds, { title: 'Đã xóa', deleted: true });
    const older = await review(open, { at: '2026-01-01T00:00:00Z' });
    const newer = await review(open, { at: '2026-02-01T00:00:00Z' });
    await review(open, { status: 'pending' });
    await review(open, { status: 'rejected' });
    await review(hidden);
    await review(deleted);

    const page = await catalog.latestReviews(query());

    expect(page.items.map((r) => r.id)).toEqual([newer, older]);
    expect(page.meta.total).toBe(2);
    expect(page.items[0].book).toMatchObject({ id: open, title: 'Đang bán', slug: expect.any(String) });
    expect(Object.keys(page.items[0].author)).toEqual(['id', 'fullName', 'avatarUrl']);
  });

  it('filters by stars, photos and verified purchase, and pages', async () => {
    const book = await seed.book(ds, { title: 'Sách' });
    const photo = await review(book, { rating: 5, images: ['https://img.test/a.webp'] });
    const bought = await review(book, { rating: 3, verified: true });
    await review(book, { rating: 4 });
    const ids = async (params: Partial<ReviewQueryDto>) =>
      (await catalog.latestReviews(query(params))).items.map((r) => r.id);

    expect(await ids({ rating: 5 })).toEqual([photo]);
    expect(await ids({ hasImage: true })).toEqual([photo]);
    expect(await ids({ verifiedOnly: true })).toEqual([bought]);
    const second = await catalog.latestReviews(query({ page: 2, limit: 2 }));
    expect(second.items).toHaveLength(1);
    expect(second.meta).toMatchObject({ total: 3, totalPages: 2 });
  });

  it('gives writers their review of one book, linking to it only while it is on sale', async () => {
    const first = await seed.book(ds, { title: 'Một' });
    const other = await seed.book(ds, { title: 'Hai' });
    const writer = await seed.user(ds, 'Tôi', 'toi@test.local');
    const created = await member.createReview(writer, first, { rating: 5, title: 'Hay' });
    await member.createReview(writer, other, { rating: 2 });

    expect(created).toMatchObject({ status: 'pending', bookTitle: 'Một', bookSlug: expect.any(String) });
    const { items } = await member.reviews(writer, mine({ bookId: first }));
    expect(items.map((r) => r.id)).toEqual([created.id]);
    expect((await member.reviews(writer, mine())).meta.total).toBe(2);
    await expect(member.createReview(writer, first, { rating: 1 })).rejects.toMatchObject({ status: 409 });

    await ds.query(`update books set status = 'hidden' where id = $1`, [first]);
    await ds.query('update books set deleted_at = now() where id = $1', [other]);

    const after = (await member.reviews(writer, mine({ sort: 'created_asc' }))).items;
    expect(after.map((r) => [r.bookTitle, r.bookSlug])).toEqual([
      ['Một', null],
      ['Hai', null],
    ]);
  });
});
