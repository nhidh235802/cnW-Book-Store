import 'reflect-metadata';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { DataSource } from 'typeorm';
import { Book } from '../../entities';
import { CategoryQueryDto } from '../taxonomy/admin-taxonomy.dto';
import { AdminTaxonomyService } from '../taxonomy/admin-taxonomy.service';
import { hasTestDb, openTestDb, resetDb, seed } from '../testing/test-db';
import { SaveBookDto } from './admin-books.dto';
import { AdminBooksService } from './admin-books.service';

const save = (params: Partial<SaveBookDto> = {}) =>
  Object.assign(new SaveBookDto(), { title: 'Sách', price: 100000 }, params);

/** Những việc màn Books / Categories cần: gallery, thứ tự danh mục, xóa hàng loạt. */
describe.skipIf(!hasTestDb)('Admin catalog screens on local Postgres', () => {
  let ds: DataSource;
  let books: AdminBooksService;
  let taxonomy: AdminTaxonomyService;

  beforeAll(async () => {
    ds = await openTestDb();
    books = new AdminBooksService(ds.getRepository(Book), ds);
    taxonomy = new AdminTaxonomyService(ds);
  }, 30000);

  afterAll(async () => {
    await ds?.destroy();
  });

  beforeEach(async () => {
    await resetDb(ds);
  });

  it('keeps the gallery order, leaves it alone when omitted and can empty it', async () => {
    const author = await seed.author(ds, 'Tác giả');
    const category = await seed.category(ds, 'Văn học');
    const id = await seed.book(ds, { title: 'Sách', authors: [author], categories: [category] });
    const urls = ['https://img.test/b.webp', 'https://img.test/a.webp'];
    const images = async () => (await books.detail(id)).imageUrls;

    await books.update(id, save({ imageUrls: urls }));
    expect(await images()).toEqual(urls);
    await books.update(id, save());
    expect(await images()).toEqual(urls);

    await books.update(id, save({ imageUrls: [] }));
    expect(await images()).toEqual([]);
  });

  it('sorts categories by their shop order', async () => {
    for (const [name, order] of [
      ['C', 2],
      ['A', 3],
      ['B', 1],
    ] as const) {
      const id = await seed.category(ds, name);
      await ds.query('update categories set sort_order = $1 where id = $2', [order, id]);
    }
    const list = async (sort: string) =>
      (await taxonomy.listCategories(Object.assign(new CategoryQueryDto(), { sort }))).items.map((c) => c.name);

    expect(await list('order_asc')).toEqual(['B', 'C', 'A']);
    expect(await list('order_desc')).toEqual(['A', 'C', 'B']);
  });

  it('bulk-deletes a parent together with its subcategory, whatever the order chosen', async () => {
    const parent = await seed.category(ds, 'Cha');
    const child = await seed.category(ds, 'Con', parent);
    const used = await seed.category(ds, 'Còn sách');
    await seed.book(ds, { title: 'Sách', categories: [used] });

    const result = await taxonomy.bulkDeleteCategories([parent, used, child]);

    expect(result.succeeded).toBe(2);
    expect(result.failed.map((f) => f.id)).toEqual([used]);
    expect((await ds.query('select count(*)::int n from categories'))[0].n).toBe(1);
  });
});
