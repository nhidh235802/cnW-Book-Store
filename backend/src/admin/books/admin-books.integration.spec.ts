import 'reflect-metadata';
import { NotFoundException } from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { DataSource } from 'typeorm';
import { Book } from '../../entities';
import { hasTestDb, openTestDb, resetDb, seed } from '../testing/test-db';
import { AdminBookQueryDto, BulkBookActionDto, CreateBookDto, SaveBookDto } from './admin-books.dto';
import { AdminBooksService } from './admin-books.service';

function query(params: Partial<AdminBookQueryDto> = {}): AdminBookQueryDto {
  return Object.assign(new AdminBookQueryDto(), params);
}

function save(params: Partial<SaveBookDto> = {}): SaveBookDto {
  return Object.assign(new SaveBookDto(), { title: 'Sách', price: 100000 }, params);
}

/** Chạy trên Postgres cục bộ (xem testing/test-db.ts); bỏ qua nếu không đặt ADMIN_TEST_DATABASE_URL. */
describe.skipIf(!hasTestDb)('AdminBooksService on local Postgres', () => {
  let ds: DataSource;
  let service: AdminBooksService;
  let adminId: string;

  beforeAll(async () => {
    ds = await openTestDb();
    service = new AdminBooksService(ds.getRepository(Book), ds);
  }, 30000);

  afterAll(async () => {
    await ds?.destroy();
  });

  beforeEach(async () => {
    await resetDb(ds);
    const [admin] = (await ds.query(
      `insert into users(email, password_hash, full_name, role, status)
       values ('admin@test.local', 'x', 'Admin', 'admin', 'active') returning id`,
    )) as { id: string }[];
    adminId = admin.id;
  });

  describe('list', () => {
    it('searches title (no accents), slug and author name', async () => {
      const nam = await seed.author(ds, 'Nguyễn Nhật Ánh');
      const other = await seed.author(ds, 'Nam Cao');
      await seed.book(ds, { title: 'Mắt biếc', authors: [nam] });
      await seed.book(ds, { title: 'Chí Phèo', authors: [other] });

      const byTitle = await service.list(query({ q: 'mat biec' }));
      expect(byTitle.items.map((b) => b.title)).toEqual(['Mắt biếc']);

      const byAuthor = await service.list(query({ q: 'nhat anh' }));
      expect(byAuthor.items.map((b) => b.title)).toEqual(['Mắt biếc']);

      await ds.query(`update books set slug = 'chi-pheo' where title = 'Chí Phèo'`);
      const bySlug = await service.list(query({ q: 'chi-pheo' }));
      expect(bySlug.items.map((b) => b.title)).toEqual(['Chí Phèo']);

      expect((await service.list(query({ q: '100%' }))).meta.total).toBe(0);
    });

    it('excludes soft-deleted books and filters by status, stock, category and author', async () => {
      const cat = await seed.category(ds, 'Văn học');
      const author = await seed.author(ds, 'Tác giả');
      await seed.book(ds, { title: 'Live', stock: 5, categories: [cat], authors: [author] });
      await seed.book(ds, { title: 'Empty', stock: 0, status: 'hidden' });
      await seed.book(ds, { title: 'Gone', deleted: true });

      expect((await service.list(query())).meta.total).toBe(2);
      expect((await service.list(query({ status: 'hidden' as never }))).items.map((b) => b.title)).toEqual(['Empty']);
      expect((await service.list(query({ inStock: true }))).items.map((b) => b.title)).toEqual(['Live']);
      expect((await service.list(query({ inStock: false }))).items.map((b) => b.title)).toEqual(['Empty']);
      expect((await service.list(query({ categoryId: cat }))).items.map((b) => b.title)).toEqual(['Live']);
      expect((await service.list(query({ authorId: author }))).items.map((b) => b.title)).toEqual(['Live']);
    });

    it('sorts price by the effective (sale) price and paginates with a correct total', async () => {
      await seed.book(ds, { title: 'Cheap sale', price: 300000 });
      await seed.book(ds, { title: 'Mid', price: 200000 });
      await seed.book(ds, { title: 'Dear', price: 400000 });
      await ds.query(`update books set sale_price = 100000 where title = 'Cheap sale'`);

      const asc = await service.list(query({ sort: 'price_asc' }));
      expect(asc.items.map((b) => b.title)).toEqual(['Cheap sale', 'Mid', 'Dear']);
      const desc = await service.list(query({ sort: 'price_desc', limit: 2, page: 1 }));
      expect(desc.items.map((b) => b.title)).toEqual(['Dear', 'Mid']);
      expect(desc.meta).toMatchObject({ total: 3, totalPages: 2 });
      expect((await service.list(query({ sort: 'price_desc', limit: 2, page: 2 }))).items).toHaveLength(1);
    });

    it('rejects an unknown sort key', async () => {
      await expect(service.list(query({ sort: 'password_asc' }))).rejects.toThrow();
    });
  });

  describe('multi author / category round trip', () => {
    it('saves several authors and categories in order and returns them all', async () => {
      const [a1, a2, a3] = [
        await seed.author(ds, 'A1'),
        await seed.author(ds, 'A2'),
        await seed.author(ds, 'A3'),
      ];
      const [c1, c2] = [await seed.category(ds, 'C1'), await seed.category(ds, 'C2')];

      const id = await service.create(
        Object.assign(new CreateBookDto(), save({ authorIds: [a3, a1, a2], categoryIds: [c1, c2] })),
        adminId,
      );
      const created = await service.detail(id);
      expect(created.authors.map((a) => a.id)).toEqual([a3, a1, a2]);
      expect(created.categories.map((c) => c.id).sort()).toEqual([c1, c2].sort());

      const { before, after } = await service.update(id, save({ authorIds: [a2], categoryIds: [c2] }));
      expect(before).toMatchObject({ authorIds: [a3, a1, a2] });
      expect(after).toMatchObject({ authorIds: [a2], categoryIds: [c2] });
      const edited = await service.detail(id);
      expect(edited.authors.map((a) => a.id)).toEqual([a2]);
      expect(edited.categories.map((c) => c.id)).toEqual([c2]);
    });

    it('rejects duplicated or unknown ids', async () => {
      const a1 = await seed.author(ds, 'A1');
      await expect(service.create(save({ authorIds: [a1, a1] }) as CreateBookDto, adminId)).rejects.toThrow();
      await expect(
        service.create(save({ categoryIds: ['00000000-0000-4000-8000-000000000000'] }) as CreateBookDto, adminId),
      ).rejects.toThrow();
    });
  });

  describe('update / delete snapshots', () => {
    it('returns the before/after snapshots used for the audit log', async () => {
      const id = await service.create(save({ title: 'Cũ', price: 100000 }) as CreateBookDto, adminId);
      const { before, after } = await service.update(id, save({ title: 'Mới', price: 150000 }));
      expect(before).toMatchObject({ title: 'Cũ', price: 100000 });
      expect(after).toMatchObject({ title: 'Mới', price: 150000 });
    });

    it('soft-deletes once: a second delete or an update of a deleted book is a 404', async () => {
      const id = await seed.book(ds, { title: 'X' });
      const before = await service.remove(id);
      expect(before).toMatchObject({ title: 'X' });
      const [row] = (await ds.query('select deleted_at from books where id = $1', [id])) as { deleted_at: Date }[];
      expect(row.deleted_at).not.toBeNull();

      await expect(service.remove(id)).rejects.toBeInstanceOf(NotFoundException);
      await expect(service.update(id, save())).rejects.toBeInstanceOf(NotFoundException);
      const [again] = (await ds.query('select deleted_at from books where id = $1', [id])) as {
        deleted_at: Date;
      }[];
      expect(again.deleted_at.getTime()).toBe(row.deleted_at.getTime());
    });
  });

  describe('bulk action', () => {
    it('changes the status of live books and reports soft-deleted or unknown ids as failed', async () => {
      const live = await seed.book(ds, { title: 'Live', status: 'active' });
      const gone = await seed.book(ds, { title: 'Gone', status: 'active', deleted: true });
      const unknown = '00000000-0000-4000-8000-000000000000';

      const result = await service.bulkAction(
        Object.assign(new BulkBookActionDto(), { action: 'hide', ids: [live, gone, unknown, live] }),
      );
      expect(result.succeeded).toBe(1);
      expect(result.failed.map((f) => f.id).sort()).toEqual([gone, unknown].sort());
      expect(result.changed).toEqual([
        { id: live, before: { title: 'Live', status: 'active' }, after: { title: 'Live', status: 'hidden' } },
      ]);

      const rows = (await ds.query('select id, status from books')) as { id: string; status: string }[];
      expect(rows.find((r) => r.id === live)?.status).toBe('hidden');
      expect(rows.find((r) => r.id === gone)?.status).toBe('active');
    });

    it('bulk-deletes live books with snapshots and does not touch already deleted ones', async () => {
      const a = await seed.book(ds, { title: 'A' });
      const b = await seed.book(ds, { title: 'B', deleted: true });
      const result = await service.bulkAction(
        Object.assign(new BulkBookActionDto(), { action: 'delete', ids: [a, b] }),
      );
      expect(result.succeeded).toBe(1);
      expect(result.failed.map((f) => f.id)).toEqual([b]);
      expect(result.changed[0]).toMatchObject({ id: a, before: { title: 'A' }, after: null });
    });
  });

  describe('validation', () => {
    const check = async (cls: new () => object, plain: object) =>
      (await validate(plainToInstance(cls, plain))).map((e) => e.property);

    it('rejects out-of-range numbers instead of overflowing the database', async () => {
      expect(await check(CreateBookDto, { title: 'x', price: 2_000_000_000 })).toContain('price');
      expect(await check(CreateBookDto, { title: 'x', price: 1, initialStock: 2_000_000 })).toContain('initialStock');
      expect(await check(CreateBookDto, { title: 'x', price: 1, pageCount: 200000 })).toContain('pageCount');
    });

    it('trims the title, treats an empty slug as auto and caps the lists at 10', async () => {
      const dto = plainToInstance(CreateBookDto, { title: '  Nhà giả kim ', price: 1, slug: '' });
      expect(dto.title).toBe('Nhà giả kim');
      expect(dto.slug).toBeUndefined();
      expect(await check(CreateBookDto, { title: '   ', price: 1 })).toContain('title');
      const ids = Array.from({ length: 11 }, (_, i) => `00000000-0000-4000-8000-${String(i).padStart(12, '0')}`);
      expect(await check(CreateBookDto, { title: 'x', price: 1, authorIds: ids })).toContain('authorIds');
    });

    it('requires at least one id for a bulk action', async () => {
      expect(await check(BulkBookActionDto, { action: 'hide', ids: [] })).toContain('ids');
    });
  });
});
