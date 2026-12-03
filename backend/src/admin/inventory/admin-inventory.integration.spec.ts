import 'reflect-metadata';
import { NotFoundException } from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { DataSource } from 'typeorm';
import { Book } from '../../entities';
import type { SettingsService } from '../../settings/settings.service';
import { AdminDashboardService } from '../dashboard/admin-dashboard.service';
import type { AdminReportsService } from '../reports/admin-reports.service';
import { hasTestDb, openTestDb, resetDb, seed } from '../testing/test-db';
import {
  AdjustStockDto,
  AdminInventoryQueryDto,
  AdminStockImportQueryDto,
  CreateStockImportDto,
} from './admin-inventory.dto';
import { AdminInventoryService } from './admin-inventory.service';

const MISSING_ID = '00000000-0000-4000-8000-000000000000';
const settings = { lowStockThreshold: async () => 5 } as unknown as SettingsService;

function query(params: Partial<AdminInventoryQueryDto> = {}): AdminInventoryQueryDto {
  return Object.assign(new AdminInventoryQueryDto(), params);
}

function adjust(type: AdjustStockDto['type'], quantity: number, note?: string): AdjustStockDto {
  return Object.assign(new AdjustStockDto(), { type, quantity, note });
}

function importOf(
  items: CreateStockImportDto['items'],
  header: { supplierName?: string; note?: string } = { supplierName: 'NCC' },
): CreateStockImportDto {
  return Object.assign(new CreateStockImportDto(), { ...header, items });
}

function importQuery(params: Partial<AdminStockImportQueryDto> = {}): AdminStockImportQueryDto {
  return Object.assign(new AdminStockImportQueryDto(), params);
}

/** Chạy trên Postgres cục bộ (xem testing/test-db.ts); bỏ qua nếu không đặt ADMIN_TEST_DATABASE_URL. */
describe.skipIf(!hasTestDb)('AdminInventoryService on local Postgres', () => {
  let ds: DataSource;
  let service: AdminInventoryService;
  let dashboard: AdminDashboardService;
  let adminId: string;

  beforeAll(async () => {
    ds = await openTestDb();
    service = new AdminInventoryService(ds.getRepository(Book), ds, settings);
    dashboard = new AdminDashboardService(ds, settings, {} as AdminReportsService);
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

  const stockOf = async (id: string) =>
    ((await ds.query('select stock from books where id = $1', [id])) as { stock: number }[])[0].stock;

  const movements = (bookId: string) =>
    ds.query(
      'select type, quantity, stock_after, ref_type, ref_id, note from stock_movements where book_id = $1 order by id',
      [bookId],
    ) as Promise<Record<string, unknown>[]>;

  describe('adjust', () => {
    it('increase, decrease and set change stock and write one movement each', async () => {
      const id = await seed.book(ds, { title: 'Kho', stock: 10 });

      expect(await service.adjust(id, adjust('increase', 5, 'nhập thêm'), adminId)).toEqual({
        bookId: id,
        stock: 15,
        previousStock: 10,
      });
      expect(await service.adjust(id, adjust('decrease', 15), adminId)).toMatchObject({
        stock: 0,
        previousStock: 15,
      });
      expect(await service.adjust(id, adjust('set', 7), adminId)).toMatchObject({ stock: 7, previousStock: 0 });

      expect(await stockOf(id)).toBe(7);
      expect(await movements(id)).toMatchObject([
        { type: 'adjustment', quantity: 5, stock_after: 15, ref_type: 'manual', note: 'nhập thêm' },
        { type: 'adjustment', quantity: -15, stock_after: 0 },
        { type: 'adjustment', quantity: 7, stock_after: 7 },
      ]);
    });

    it('rejects over-decrease, a no-op set and quantity 0, leaving stock untouched', async () => {
      const id = await seed.book(ds, { title: 'Ít', stock: 3 });
      await expect(service.adjust(id, adjust('decrease', 4), adminId)).rejects.toMatchObject({ status: 422 });
      await expect(service.adjust(id, adjust('set', 3), adminId)).rejects.toMatchObject({ status: 422 });
      await expect(service.adjust(id, adjust('increase', 0), adminId)).rejects.toMatchObject({ status: 422 });
      expect(await stockOf(id)).toBe(3);
      expect(await movements(id)).toEqual([]);
    });

    it('returns 404 for a missing or soft-deleted book in every mode', async () => {
      const gone = await seed.book(ds, { title: 'Đã xóa', stock: 3, deleted: true });
      for (const id of [gone, MISSING_ID]) {
        for (const type of ['increase', 'decrease', 'set'] as const) {
          await expect(service.adjust(id, adjust(type, 1), adminId)).rejects.toThrow(NotFoundException);
        }
      }
      expect(await stockOf(gone)).toBe(3);
    });

    it('concurrent decreases never go below zero', async () => {
      const id = await seed.book(ds, { title: 'Tranh', stock: 5 });
      const results = await Promise.allSettled(
        Array.from({ length: 8 }, () => service.adjust(id, adjust('decrease', 1), adminId)),
      );
      expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(5);
      expect(await stockOf(id)).toBe(0);
      expect((await movements(id)).map((m) => m.stock_after).sort()).toEqual([0, 1, 2, 3, 4]);
    });
  });

  describe('createImport', () => {
    it('adds stock to every book, records cost and writes import movements', async () => {
      const a = await seed.book(ds, { title: 'A', stock: 1 });
      const b = await seed.book(ds, { title: 'B', stock: 0 });

      const importId = await service.createImport(
        importOf([
          { bookId: a, quantity: 4, unitCost: 1000 },
          { bookId: b, quantity: 2, unitCost: 500 },
        ]),
        adminId,
      );

      expect(await stockOf(a)).toBe(5);
      expect(await stockOf(b)).toBe(2);
      expect(await movements(a)).toMatchObject([
        { type: 'import', quantity: 4, stock_after: 5, ref_type: 'import', ref_id: importId },
      ]);
      const detail = await service.importDetail(importId);
      expect(detail).toMatchObject({ totalCost: 5000, itemCount: 2, supplierName: 'NCC' });

      // Xóa mềm một cuốn: phiếu nhập cũ vẫn đọc được.
      await ds.getRepository(Book).softDelete({ id: a });
      expect((await service.importDetail(importId)).items.map((i) => i.title).sort()).toEqual(['A', 'B']);
    });

    it('is all-or-nothing when one book is soft-deleted', async () => {
      const a = await seed.book(ds, { title: 'A', stock: 1 });
      const gone = await seed.book(ds, { title: 'Gone', deleted: true });
      await expect(
        service.createImport(
          importOf([
            { bookId: a, quantity: 4, unitCost: 1000 },
            { bookId: gone, quantity: 1, unitCost: 1 },
          ]),
          adminId,
        ),
      ).rejects.toMatchObject({ status: 422 });
      expect(await stockOf(a)).toBe(1);
      expect((await service.listImports(importQuery())).meta.total).toBe(0);
    });

    it('concurrent imports of the same books in opposite order do not deadlock', async () => {
      const a = await seed.book(ds, { title: 'A', stock: 0 });
      const b = await seed.book(ds, { title: 'B', stock: 0 });
      const line = (bookId: string) => ({ bookId, quantity: 1, unitCost: 0 });
      await Promise.all(
        Array.from({ length: 10 }, (_, i) =>
          service.createImport(importOf(i % 2 ? [line(a), line(b)] : [line(b), line(a)]), adminId),
        ),
      );
      expect(await stockOf(a)).toBe(10);
      expect(await stockOf(b)).toBe(10);
    });

    it('rejects a total cost beyond the safe integer range and an oversized unit cost', async () => {
      const ids = await Promise.all(Array.from({ length: 10 }, (_, i) => seed.book(ds, { title: `S${i}` })));
      await expect(
        service.createImport(
          importOf(ids.map((bookId) => ({ bookId, quantity: 1_000_000, unitCost: 1_000_000_000 }))),
          adminId,
        ),
      ).rejects.toMatchObject({ status: 422 });

      const dto = plainToInstance(CreateStockImportDto, {
        items: [{ bookId: ids[0], quantity: 1, unitCost: 1_000_000_001 }],
      });
      expect(await validate(dto)).toHaveLength(1);
    });
  });

  describe('import list', () => {
    const line = (bookId: string, unitCost: number) => [{ bookId, quantity: 1, unitCost }];
    const suppliers = async (params: Partial<AdminStockImportQueryDto>) =>
      (await service.listImports(importQuery(params))).items.map((row) => row.supplierName);

    it('searches supplier and note without accents and sorts by date or cost', async () => {
      const a = await seed.book(ds, { title: 'A' });
      await service.createImport(importOf(line(a, 300), { supplierName: 'Nhã Nam' }), adminId);
      await service.createImport(importOf(line(a, 100), { supplierName: 'Fahasa', note: 'đợt tết' }), adminId);
      await service.createImport(importOf(line(a, 200), {}), adminId);

      expect(await suppliers({})).toEqual([null, 'Fahasa', 'Nhã Nam']);
      expect(await suppliers({ sort: 'created_asc' })).toEqual(['Nhã Nam', 'Fahasa', null]);
      expect(await suppliers({ sort: 'cost_desc' })).toEqual(['Nhã Nam', null, 'Fahasa']);
      expect(await suppliers({ q: 'nha nam' })).toEqual(['Nhã Nam']);
      expect(await suppliers({ q: 'dot tet' })).toEqual(['Fahasa']);
      expect(await suppliers({ q: '%' })).toEqual([]);
    });

    it('trims supplier and note, saving blanks as null', async () => {
      const a = await seed.book(ds, { title: 'A' });
      const id = await service.createImport(importOf(line(a, 1), { supplierName: '  Kim Đồng ', note: '   ' }), adminId);
      expect(await service.importDetail(id)).toMatchObject({ supplierName: 'Kim Đồng', note: null });
    });

    it('rejects a line that is not an object', async () => {
      for (const items of [[null], [1], [[]]]) {
        expect(await validate(plainToInstance(CreateStockImportDto, { items }))).not.toEqual([]);
      }
    });

    it('still names the admin who was deleted since', async () => {
      const a = await seed.book(ds, { title: 'A' });
      const id = await service.createImport(importOf(line(a, 1)), adminId);
      await ds.query('update users set deleted_at = now() where id = $1', [adminId]);

      expect((await service.listImports(importQuery())).items[0].createdByName).toBe('Admin');
      expect((await service.importDetail(id)).createdByName).toBe('Admin');
      expect((await service.movements(a, query())).items[0].createdByName).toBe('Admin');
    });
  });

  describe('one book', () => {
    it('keeps stock and history readable after the book is soft-deleted', async () => {
      const author = await seed.author(ds, 'Tô Hoài');
      const id = await seed.book(ds, { title: 'Dế mèn', stock: 2, authors: [author] });
      await service.adjust(id, adjust('increase', 1), adminId);
      await ds.getRepository(Book).softDelete({ id });

      expect(await service.book(id)).toMatchObject({
        bookId: id,
        title: 'Dế mèn',
        stock: 3,
        deleted: true,
        authors: [{ id: author, name: 'Tô Hoài' }],
      });
      expect((await service.movements(id, query())).meta.total).toBe(1);
    });

    it('returns 404 for a book that never existed', async () => {
      await expect(service.book(MISSING_ID)).rejects.toThrow(NotFoundException);
      await expect(service.movements(MISSING_ID, query())).rejects.toThrow(NotFoundException);
    });

    it('labels each movement with the order, return or import behind it, newest first', async () => {
      const id = await seed.book(ds, { title: 'A', stock: 10 });
      const buyer = await seed.user(ds, 'Buyer', 'buyer@test.local');
      const order = await seed.order(ds, {
        bookId: id,
        userId: buyer,
        path: ['confirmed', 'shipping', 'delivered'],
      });
      const [request] = (await ds.query(
        `insert into return_requests(order_id, user_id, reason, image_urls, seal_confirmed)
         values ($1, $2, 'x', array['a'], true) returning id`,
        [order.id, buyer],
      )) as { id: string }[];
      await ds.query(
        `insert into stock_movements(book_id, type, quantity, stock_after, ref_type, ref_id)
         values ($1, 'sale', -1, 9, 'order', $2), ($1, 'return', 1, 10, 'return', $3)`,
        [id, order.id, request.id],
      );
      const importId = await service.createImport(importOf([{ bookId: id, quantity: 1, unitCost: 0 }]), adminId);
      await service.adjust(id, adjust('decrease', 1), adminId);

      expect((await service.movements(id, query())).items).toMatchObject([
        { type: 'adjustment', refType: 'manual', refLabel: null },
        { type: 'import', refId: importId, refLabel: 'NCC' },
        { type: 'return', refId: request.id, refLabel: order.code },
        { type: 'sale', refId: order.id, refLabel: order.code },
      ]);
    });
  });

  describe('list and stats', () => {
    /** Ngưỡng 5: Out(0), Low(5), Plenty(6), một cuốn ẩn sắp hết, một cuốn ngừng kinh doanh và một cuốn đã xóa. */
    async function seedShelf() {
      await seed.book(ds, { title: 'Out', stock: 0 });
      await seed.book(ds, { title: 'Low', stock: 5 });
      await seed.book(ds, { title: 'Plenty', stock: 6 });
      await seed.book(ds, { title: 'Hidden low', stock: 2, status: 'hidden' });
      await seed.book(ds, { title: 'Dropped', stock: 0, status: 'discontinued' });
      await seed.book(ds, { title: 'Deleted', stock: 0, deleted: true });
    }

    const titles = async (params: Partial<AdminInventoryQueryDto>) =>
      (await service.list(query(params))).items.map((row) => row.title);

    it('uses one low-stock rule for tabs, stats and the dashboard', async () => {
      await seedShelf();
      expect(await titles({ stockState: 'low' })).toEqual(['Out', 'Hidden low', 'Low']);
      expect(await titles({ stockState: 'out' })).toEqual(['Out']);
      expect(await titles({ stockState: 'in' })).toEqual(['Plenty']);
      expect(await titles({})).toHaveLength(5);
      expect(await service.stats()).toEqual({
        totalBooks: 5,
        lowStock: 3,
        outOfStock: 1,
        lowStockThreshold: 5,
      });
      expect((await dashboard.lowStock(20)).map((row: { title: unknown }) => row.title)).toEqual([
        'Out',
        'Hidden low',
        'Low',
      ]);
    });

    it('returns authors, categories and price, and filters by category and author name', async () => {
      const category = await seed.category(ds, 'Văn học');
      const first = await seed.author(ds, 'Nguyễn Nhật Ánh');
      await seed.book(ds, { title: 'Mắt biếc', price: 90000, categories: [category], authors: [first] });
      await seed.book(ds, { title: 'Khác' });

      const page = await service.list(query({ categoryId: category }));
      expect(page.meta.total).toBe(1);
      expect(page.items[0]).toMatchObject({
        title: 'Mắt biếc',
        price: 90000,
        salePrice: null,
        lowStockThreshold: 5,
        authors: [{ id: first, name: 'Nguyễn Nhật Ánh' }],
        categories: [{ id: category, name: 'Văn học' }],
      });
      expect(await titles({ q: 'nhat anh' })).toEqual(['Mắt biếc']);
      expect(await titles({ q: 'mat biec' })).toEqual(['Mắt biếc']);
    });

    it('sorts and paginates on the server', async () => {
      await seedShelf();
      const page = await service.list(query({ sort: 'title_asc', limit: 2, page: 2 }));
      expect(page.meta).toMatchObject({ total: 5, totalPages: 3 });
      expect(page.items.map((row) => row.title)).toEqual(['Low', 'Out']);
    });
  });
});
