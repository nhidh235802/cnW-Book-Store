import 'reflect-metadata';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { DataSource } from 'typeorm';
import { hasTestDb, openTestDb, resetDb, seed } from '../admin/testing/test-db';
import { Author, Book, Category, Favorite, Publisher, Review } from '../entities';
import { CatalogService } from './catalog.service';

/** Chạy trên Postgres cục bộ (xem testing/test-db.ts); bỏ qua nếu không đặt ADMIN_TEST_DATABASE_URL. */
describe.skipIf(!hasTestDb)('Recommendations', () => {
  let ds: DataSource;
  let catalog: CatalogService;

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
  }, 30000);

  afterAll(async () => {
    await ds?.destroy();
  });

  beforeEach(async () => {
    await resetDb(ds);
  });

  let people = 0;
  const person = () => {
    people += 1;
    return seed.user(ds, `Bạn đọc ${people}`, `r${people}@test.local`);
  };

  async function favorite(userId: string, bookId: string, daysAgo = 0) {
    await ds.query(
      `insert into favorites(user_id, book_id, created_at) values ($1, $2, now() - make_interval(days => $3))`,
      [userId, bookId, daysAgo],
    );
  }

  const FLOW: Record<string, string[]> = {
    pending_confirmation: [],
    confirmed: ['confirmed'],
    shipping: ['confirmed', 'shipping'],
    delivery_refused: ['confirmed', 'shipping', 'delivery_refused'],
    delivered: ['confirmed', 'shipping', 'delivered'],
    completed: ['confirmed', 'shipping', 'delivered', 'completed'],
  };

  /** Đơn COD của `userId` dừng ở `status`; `deliveredDaysAgo` ghi mốc giao hàng (service thật tự ghi). */
  async function order(
    userId: string,
    bookId: string,
    status = 'delivered',
    o: { quantity?: number; deliveredDaysAgo?: number } = {},
  ) {
    const { id } = await seed.order(ds, { bookId, userId, quantity: o.quantity, path: FLOW[status] });
    if (status === 'delivered' || status === 'completed') {
      await ds.query(`update orders set delivered_at = now() - make_interval(days => $2) where id = $1`, [
        id,
        o.deliveredDaysAgo ?? 0,
      ]);
    }
  }

  const titles = async (userId?: string, limit = 10) =>
    (await catalog.recommendations(limit, userId)).map((b) => b.title);

  it('ranks by last-30-day sales and favorites for visitors without history', async () => {
    const sold = await seed.book(ds, { title: 'Bán 2' });
    const mixed = await seed.book(ds, { title: 'Bán 2 thích 1' });
    const liked = await seed.book(ds, { title: 'Thích 1' });
    const old = await seed.book(ds, { title: 'Cũ' });
    const a = await person();
    const b = await person();
    await order(a, sold, 'delivered', { quantity: 2 });
    await order(a, mixed, 'completed', { quantity: 2 });
    await favorite(a, mixed);
    await favorite(b, liked);
    // Ngoài 30 ngày hoặc chưa giao thì không tính.
    await order(b, old, 'delivered', { quantity: 50, deliveredDaysAgo: 31 });
    await order(b, old, 'shipping', { quantity: 50 });
    await favorite(a, old, 31);

    expect(await titles()).toEqual(['Bán 2 thích 1', 'Bán 2', 'Thích 1', 'Cũ']);
    // Tài khoản chưa mua, chưa thích gì cũng nhận cùng thứ tự.
    expect(await titles(await person())).toEqual(await titles());
  });

  it('falls back to all-time sales when nothing happened lately', async () => {
    await seed.book(ds, { title: 'Ít' });
    const classic = await seed.book(ds, { title: 'Nhiều' });
    await ds.query('update books set sold_count = 9 where id = $1', [classic]);

    expect(await titles()).toEqual(['Nhiều', 'Ít']);
    expect(await titles(undefined, 1)).toEqual(['Nhiều']);
  });

  it('puts the reader’s authors above their categories, and both above popularity', async () => {
    const author = await seed.author(ds, 'Tác giả quen');
    const category = await seed.category(ds, 'Thể loại quen');
    const bought = await seed.book(ds, { title: 'Đã mua', authors: [author] });
    const saved = await seed.book(ds, { title: 'Đã thích', categories: [category] });
    await seed.book(ds, { title: 'Cùng tác giả và thể loại', authors: [author], categories: [category] });
    await seed.book(ds, { title: 'Cùng tác giả', authors: [author] });
    await seed.book(ds, { title: 'Cùng thể loại', categories: [category] });
    const popular = await seed.book(ds, { title: 'Đang hot' });
    const reader = await person();
    await order(reader, bought, 'delivered', { deliveredDaysAgo: 60 });
    await favorite(reader, saved, 60);
    await order(await person(), popular, 'delivered', { quantity: 20 });

    // Điểm: 3, 2, 1 (thể loại) và 1 (phổ biến nhất); hòa 1-1 thì xét sold_count rồi mới đến ngày tạo.
    await ds.query('update books set sold_count = 20 where id = $1', [popular]);

    expect(await titles(reader)).toEqual([
      'Cùng tác giả và thể loại',
      'Cùng tác giả',
      'Đang hot',
      'Cùng thể loại',
    ]);
  });

  it('leaves out books already bought or saved, and books not on sale', async () => {
    const reader = await person();
    for (const status of ['pending_confirmation', 'confirmed', 'shipping', 'delivered', 'completed']) {
      await order(reader, await seed.book(ds, { title: `Đã đặt ${status}` }), status);
    }
    await favorite(reader, await seed.book(ds, { title: 'Đã lưu' }));
    await order(reader, await seed.book(ds, { title: 'Từ chối nhận' }), 'delivery_refused');
    await seed.book(ds, { title: 'Ẩn', status: 'hidden' });
    await seed.book(ds, { title: 'Ngừng bán', status: 'discontinued' });
    await seed.book(ds, { title: 'Đã xóa', deleted: true });
    await seed.book(ds, { title: 'Mới' });
    // Đơn của người khác không loại sách của mình.
    const other = await seed.book(ds, { title: 'Người khác mua' });
    await order(await person(), other);

    expect((await titles(reader)).sort()).toEqual(['Mới', 'Người khác mua', 'Từ chối nhận'].sort());
  });

  it('returns book cards, with the favorite flag only when signed in', async () => {
    const author = await seed.author(ds, 'Nam Cao');
    await seed.book(ds, { title: 'Chí Phèo', authors: [author] });

    const [guest] = await catalog.recommendations(5);
    const [member] = await catalog.recommendations(5, await person());

    expect(guest).toMatchObject({ title: 'Chí Phèo', authors: [{ name: 'Nam Cao' }], inStock: true });
    expect(guest).not.toHaveProperty('isFavorited');
    expect(member).toMatchObject({ isFavorited: false });
    await resetDb(ds);
    expect(await catalog.recommendations(5)).toEqual([]);
  });
});
