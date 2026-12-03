import 'reflect-metadata';
import { ConflictException, NotFoundException } from '@nestjs/common';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { DataSource } from 'typeorm';
import { hasTestDb, openTestDb, resetDb, seed } from '../testing/test-db';
import { CategoryQueryDto, TaxonomyQueryDto } from './admin-taxonomy.dto';
import { AdminTaxonomyService } from './admin-taxonomy.service';

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

function query<T extends TaxonomyQueryDto>(dto: T, params: Partial<T> = {}): T {
  return Object.assign(dto, params);
}

/** Chạy trên Postgres cục bộ (xem testing/test-db.ts); bỏ qua nếu không đặt ADMIN_TEST_DATABASE_URL. */
describe.skipIf(!hasTestDb)('AdminTaxonomyService on local Postgres', () => {
  let ds: DataSource;
  let service: AdminTaxonomyService;

  beforeAll(async () => {
    ds = await openTestDb();
    service = new AdminTaxonomyService(ds);
  }, 30000);

  afterAll(async () => {
    await ds?.destroy();
  });

  beforeEach(async () => {
    await resetDb(ds);
  });

  describe('categories list', () => {
    it('counts only books that are not soft-deleted and sorts by that count', async () => {
      const fiction = await seed.category(ds, 'Văn học');
      const science = await seed.category(ds, 'Khoa học');
      await seed.category(ds, 'Trống');
      await seed.book(ds, { title: 'A', categories: [fiction] });
      await seed.book(ds, { title: 'B', categories: [fiction, science] });
      await seed.book(ds, { title: 'C', categories: [science], deleted: true });

      const desc = await service.listCategories(query(new CategoryQueryDto(), { sort: 'books_desc' }));
      expect(desc.items.map((c) => [c.name, c.bookCount])).toEqual([
        ['Văn học', 2],
        ['Khoa học', 1],
        ['Trống', 0],
      ]);
      expect(desc.meta).toMatchObject({ total: 3, totalPages: 1 });

      const asc = await service.listCategories(query(new CategoryQueryDto(), { sort: 'books_asc' }));
      expect(asc.items.map((c) => c.bookCount)).toEqual([0, 1, 2]);
    });

    it('filters by level, joins the parent name and searches without accents', async () => {
      const parent = await seed.category(ds, 'Văn học');
      await seed.category(ds, 'Tiểu thuyết', parent);
      await seed.category(ds, 'Kinh tế');

      const top = await service.listCategories(query(new CategoryQueryDto(), { level: 'top', sort: 'name_asc' }));
      expect(top.items.map((c) => c.name)).toEqual(['Kinh tế', 'Văn học']);

      const sub = await service.listCategories(query(new CategoryQueryDto(), { level: 'sub' }));
      expect(sub.items).toHaveLength(1);
      expect(sub.items[0]).toMatchObject({ name: 'Tiểu thuyết', parentName: 'Văn học' });

      const found = await service.listCategories(query(new CategoryQueryDto(), { q: 'van hoc' }));
      expect(found.items.map((c) => c.name)).toEqual(['Văn học']);
    });

    it('paginates with a correct total and orders by last update', async () => {
      for (const name of ['One', 'Two', 'Three']) await seed.category(ds, name);
      await ds.query(`update categories set updated_at = now() + interval '1 hour' where name = 'Two'`);

      const first = await service.listCategories(
        query(new CategoryQueryDto(), { limit: 2, page: 1, sort: 'updated_desc' }),
      );
      expect(first.meta).toMatchObject({ total: 3, totalPages: 2, page: 1, limit: 2 });
      expect(first.items).toHaveLength(2);
      expect(first.items[0].name).toBe('Two');

      const second = await service.listCategories(
        query(new CategoryQueryDto(), { limit: 2, page: 2, sort: 'updated_desc' }),
      );
      expect(second.items).toHaveLength(1);
    });

    it('rejects an unknown sort key', async () => {
      await expect(
        service.listCategories(query(new CategoryQueryDto(), { sort: 'password_asc' })),
      ).rejects.toThrow();
    });
  });

  describe('authors list', () => {
    it('counts live books only and supports the books/name/updated sorts', async () => {
      const a = await seed.author(ds, 'Nguyễn Nhật Ánh');
      const b = await seed.author(ds, 'Nam Cao');
      await seed.book(ds, { title: 'B1', authors: [a] });
      await seed.book(ds, { title: 'B2', authors: [a] });
      await seed.book(ds, { title: 'B3', authors: [b], deleted: true });

      const byBooks = await service.listAuthors(query(new TaxonomyQueryDto(), { sort: 'books_desc' }));
      expect(byBooks.items.map((x) => [x.name, x.bookCount])).toEqual([
        ['Nguyễn Nhật Ánh', 2],
        ['Nam Cao', 0],
      ]);
      const byName = await service.listAuthors(query(new TaxonomyQueryDto(), { sort: 'name_asc' }));
      expect(byName.items.map((x) => x.name)).toEqual(['Nam Cao', 'Nguyễn Nhật Ánh']);
      const found = await service.listAuthors(query(new TaxonomyQueryDto(), { q: 'nhat anh' }));
      expect(found.items.map((x) => x.name)).toEqual(['Nguyễn Nhật Ánh']);
    });
  });

  describe('delete guards', () => {
    it('refuses to delete a category with live books, allows it once only soft-deleted books remain', async () => {
      const category = await seed.category(ds, 'Văn học');
      const live = await seed.book(ds, { title: 'Live', categories: [category] });
      await expect(service.deleteCategory(category)).rejects.toBeInstanceOf(ConflictException);

      await ds.query('update books set deleted_at = now() where id = $1', [live]);
      const before = await service.deleteCategory(category);
      expect(before).toMatchObject({ name: 'Văn học' });
      await expect(service.categoryDetail(category)).rejects.toBeInstanceOf(NotFoundException);
    });

    it('refuses to delete a category that has subcategories', async () => {
      const parent = await seed.category(ds, 'Cha');
      await seed.category(ds, 'Con', parent);
      await expect(service.deleteCategory(parent)).rejects.toThrow('danh mục con');
    });

    it('refuses to delete an author with live books and returns 404 for unknown ids', async () => {
      const author = await seed.author(ds, 'Nam Cao');
      await seed.book(ds, { title: 'Chí Phèo', authors: [author] });
      await expect(service.deleteAuthor(author)).rejects.toBeInstanceOf(ConflictException);
      await expect(service.deleteAuthor('00000000-0000-4000-8000-000000000000')).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });

    it('deletes a publisher whose only books are soft-deleted and clears their publisher_id', async () => {
      const publisher = await seed.publisher(ds, 'NXB Trẻ');
      const book = await seed.book(ds, { title: 'Old', publisherId: publisher, deleted: true });
      await service.deletePublisher(publisher);
      const [row] = (await ds.query('select publisher_id from books where id = $1', [book])) as {
        publisher_id: string | null;
      }[];
      expect(row.publisher_id).toBeNull();
    });

    it('waits for a concurrent book link instead of deleting the category and losing the link', async () => {
      const category = await seed.category(ds, 'Văn học');
      const book = await seed.book(ds, { title: 'Linking' });

      // Giao dịch A gắn sách vào danh mục nhưng chưa commit → giữ khóa KEY SHARE trên dòng danh mục.
      const runner = ds.createQueryRunner();
      await runner.connect();
      await runner.startTransaction();
      await runner.query('insert into book_categories(book_id, category_id) values ($1, $2)', [book, category]);

      let settled = false;
      const pending = service.deleteCategory(category).then(
        () => 'deleted',
        (error: unknown) => (error instanceof ConflictException ? 'conflict' : 'other'),
      );
      void pending.then(() => {
        settled = true;
      });
      await sleep(400);
      expect(settled).toBe(false); // FOR UPDATE đang chờ giao dịch A

      await runner.commitTransaction();
      await runner.release();
      expect(await pending).toBe('conflict'); // thấy sách vừa gắn → từ chối thay vì xóa mất liên kết
      const [{ n }] = (await ds.query('select count(*)::int as n from book_categories where category_id = $1', [
        category,
      ])) as { n: number }[];
      expect(n).toBe(1);
    });
  });

  describe('lookups and audit snapshots', () => {
    it('returns the unpaged dropdown data', async () => {
      const parent = await seed.category(ds, 'Cha');
      await seed.category(ds, 'Con', parent);
      await seed.author(ds, 'Nam Cao');
      await seed.publisher(ds, 'NXB Trẻ');
      const lookups = await service.lookups();
      expect(lookups.categories).toHaveLength(2);
      expect(lookups.categories.find((c) => c.name === 'Con')?.parentId).toBe(parent);
      expect(lookups.authors).toHaveLength(1);
      expect(lookups.publishers).toHaveLength(1);
    });

    it('update returns the BEFORE snapshot for audit old_values', async () => {
      const author = await seed.author(ds, 'Nam Cao');
      const before = await service.updateAuthor(author, { name: 'Nam Cao (mới)', bio: 'bio' });
      expect(before).toMatchObject({ name: 'Nam Cao', bio: null });
      expect((await service.authorDetail(author)).name).toBe('Nam Cao (mới)');
    });
  });
});
