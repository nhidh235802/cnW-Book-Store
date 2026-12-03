import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, EntityManager, Repository } from 'typeorm';
import { toPage } from '../../common/dto/page.dto';
import { parseSort } from '../../common/dto/sort';
import { validationError } from '../../common/errors';
import {
  Book,
  StockImport,
  StockImportItem,
  StockMovement,
  StockMovementRefType,
  StockMovementType,
} from '../../entities';
import { SettingsService } from '../../settings/settings.service';
import { escapeLike, lowStockSql } from '../admin.util';
import {
  AdjustStockDto,
  AdminInventoryQueryDto,
  AdminStockImportQueryDto,
  CreateStockImportDto,
} from './admin-inventory.dto';

const INVENTORY_SORTS = { stock: 'b.stock', title: 'b.title', updated: 'b.updatedAt' };
const IMPORT_SORTS = { created: 's.createdAt', cost: 's.totalCost' };

export interface Ref {
  id: string;
  name: string;
}

/** A01 phần kho — tồn kho, điều chỉnh, phiếu nhập. */
@Injectable()
export class AdminInventoryService {
  constructor(
    @InjectRepository(Book) private readonly books: Repository<Book>,
    private readonly db: DataSource,
    private readonly settings: SettingsService,
  ) {}

  async stats() {
    const threshold = await this.settings.lowStockThreshold();
    const [row] = (await this.db.query(
      `select count(*)::int as total_books,
              count(*) filter (where ${lowStockSql('b', '$1')})::int as low_stock,
              count(*) filter (where ${lowStockSql('b', '0')})::int as out_of_stock
       from books b where b.deleted_at is null`,
      [threshold],
    )) as { total_books: number; low_stock: number; out_of_stock: number }[];
    return {
      totalBooks: row.total_books,
      lowStock: row.low_stock,
      outOfStock: row.out_of_stock,
      lowStockThreshold: threshold,
    };
  }

  async list(q: AdminInventoryQueryDto) {
    const threshold = await this.settings.lowStockThreshold();
    const qb = this.books.createQueryBuilder('b');
    if (q.q?.trim()) {
      qb.andWhere(
        `(public.f_unaccent(b.title) ILIKE public.f_unaccent(:kw)
          OR EXISTS (
            SELECT 1 FROM book_authors ba JOIN authors a ON a.id = ba.author_id
            WHERE ba.book_id = b.id AND public.f_unaccent(a.name) ILIKE public.f_unaccent(:kw)
          ))`,
        { kw: `%${escapeLike(q.q.trim())}%` },
      );
    }
    if (q.categoryId) {
      qb.andWhere(
        'EXISTS (SELECT 1 FROM book_categories bc WHERE bc.book_id = b.id AND bc.category_id = :cid)',
        { cid: q.categoryId },
      );
    }
    if (q.stockState === 'out') qb.andWhere(lowStockSql('b', '0'));
    if (q.stockState === 'low') qb.andWhere(lowStockSql('b', ':threshold'), { threshold });
    if (q.stockState === 'in') qb.andWhere('b.stock > :threshold', { threshold });

    const order = parseSort(q.sort, INVENTORY_SORTS, { column: 'b.stock', dir: 'ASC' });
    qb.orderBy(order.column, order.dir).addOrderBy('b.id', 'ASC').skip(q.skip).take(q.limit);
    const [rows, total] = await qb.getManyAndCount();
    const links = await this.loadLinks(rows.map((b) => b.id));
    return toPage(rows.map((b) => this.toRow(b, links, threshold)), total, q);
  }

  /** `previousStock` chỉ dành cho audit `old_values`; controller không trả ra ngoài. */
  async adjust(bookId: string, dto: AdjustStockDto, adminId: string) {
    if (dto.type !== 'set' && dto.quantity < 1) {
      throw validationError('quantity', 'quantity phải ≥ 1');
    }
    return this.db.transaction(async (em) => {
      let stockAfter: number;
      let delta: number;
      if (dto.type === 'increase') {
        const next = await this.addStock(em, bookId, dto.quantity);
        if (next === null) throw new NotFoundException('Không tìm thấy sách');
        delta = dto.quantity;
        stockAfter = next;
      } else if (dto.type === 'decrease') {
        const next = await this.addStock(em, bookId, -dto.quantity);
        if (next === null) {
          const exists = await em.getRepository(Book).existsBy({ id: bookId });
          if (!exists) throw new NotFoundException('Không tìm thấy sách');
          throw validationError('quantity', 'Không đủ tồn để trừ');
        }
        delta = -dto.quantity;
        stockAfter = next;
      } else {
        const rows = (await em.query(
          'select stock from books where id = $1 and deleted_at is null for update',
          [bookId],
        )) as { stock: number }[];
        if (!rows.length) throw new NotFoundException('Không tìm thấy sách');
        delta = dto.quantity - rows[0].stock;
        if (delta === 0) throw validationError('quantity', 'Tồn kho đã bằng giá trị này');
        await em.query('update books set stock = $1 where id = $2', [dto.quantity, bookId]);
        stockAfter = dto.quantity;
      }

      await em.getRepository(StockMovement).insert({
        bookId,
        type: StockMovementType.Adjustment,
        quantity: delta,
        stockAfter,
        refType: StockMovementRefType.Manual,
        note: dto.note ?? null,
        createdById: adminId,
      });
      return { bookId, stock: stockAfter, previousStock: stockAfter - delta };
    });
  }

  /** Một cuốn cho màn lịch sử và form nhập; sách đã xóa mềm vẫn xem được. */
  async book(bookId: string) {
    const book = await this.books.findOne({ where: { id: bookId }, withDeleted: true });
    if (!book) throw new NotFoundException('Không tìm thấy sách');
    const { authors } = await this.loadLinks([bookId]);
    return {
      bookId: book.id,
      title: book.title,
      slug: book.slug,
      coverUrl: book.coverUrl,
      status: book.status,
      stock: book.stock,
      deleted: book.deletedAt !== null,
      authors: authors.get(book.id) ?? [],
    };
  }

  async movements(bookId: string, q: { page: number; limit: number; skip: number }) {
    // Phiếu nhập cũ vẫn dẫn tới lịch sử của sách đã xóa mềm.
    if (!(await this.books.exists({ where: { id: bookId }, withDeleted: true }))) {
      throw new NotFoundException('Không tìm thấy sách');
    }
    const [rows, total] = await this.db
      .getRepository(StockMovement)
      .createQueryBuilder('m')
      // Người làm đã bị xóa mềm vẫn phải hiện tên.
      .withDeleted()
      .leftJoinAndSelect('m.createdBy', 'u')
      .where('m.bookId = :bookId', { bookId })
      .orderBy('m.createdAt', 'DESC')
      .addOrderBy('m.id', 'DESC')
      .skip(q.skip)
      .take(q.limit)
      .getManyAndCount();
    const labels = await this.refLabels(rows);
    return toPage(
      rows.map((m) => ({
        id: m.id,
        type: m.type,
        quantity: m.quantity,
        stockAfter: m.stockAfter,
        refType: m.refType,
        refId: m.refId,
        refLabel: (m.refId && labels.get(m.refId)) || null,
        note: m.note,
        createdByName: m.createdBy?.fullName ?? null,
        createdAt: m.createdAt,
      })),
      total,
      q,
    );
  }

  async createImport(dto: CreateStockImportDto, adminId: string) {
    const bookIds = dto.items.map((i) => i.bookId);
    if (new Set(bookIds).size !== bookIds.length) {
      throw validationError('items', 'bookId bị lặp trong phiếu nhập');
    }
    const totalCost = dto.items.reduce((s, i) => s + i.quantity * i.unitCost, 0);
    if (!Number.isSafeInteger(totalCost)) {
      throw validationError('items', 'Tổng giá trị phiếu nhập quá lớn');
    }
    // dbV2 §3.2: khóa nhiều sách theo id tăng dần để không deadlock.
    const items = [...dto.items].sort((a, b) => (a.bookId.toLowerCase() < b.bookId.toLowerCase() ? -1 : 1));
    const supplierName = dto.supplierName?.trim() || null;
    const note = dto.note?.trim() || null;
    return this.db.transaction(async (em) => {
      const locked = (await em.query(
        'select id from books where id = any($1::uuid[]) and deleted_at is null order by id for update',
        [bookIds],
      )) as { id: string }[];
      if (locked.length !== bookIds.length) {
        throw validationError('items', 'Có bookId không tồn tại hoặc đã bị xóa');
      }
      const stockImport = await em.getRepository(StockImport).save({
        supplierName,
        note,
        totalCost,
        createdById: adminId,
      });
      await em.getRepository(StockImportItem).insert(
        dto.items.map((i) => ({
          importId: stockImport.id,
          bookId: i.bookId,
          quantity: i.quantity,
          unitCost: i.unitCost,
        })),
      );
      for (const item of items) {
        const stockAfter = await this.addStock(em, item.bookId, item.quantity);
        await em.getRepository(StockMovement).insert({
          bookId: item.bookId,
          type: StockMovementType.Import,
          quantity: item.quantity,
          stockAfter: stockAfter!,
          refType: StockMovementRefType.Import,
          refId: stockImport.id,
          createdById: adminId,
        });
      }
      return stockImport.id;
    });
  }

  async listImports(q: AdminStockImportQueryDto) {
    const qb = this.db
      .getRepository(StockImport)
      .createQueryBuilder('s')
      .withDeleted()
      .leftJoinAndSelect('s.createdBy', 'u');
    if (q.q?.trim()) {
      qb.andWhere(
        `(public.f_unaccent(coalesce(s.supplierName, '')) ILIKE public.f_unaccent(:kw)
          OR public.f_unaccent(coalesce(s.note, '')) ILIKE public.f_unaccent(:kw))`,
        { kw: `%${escapeLike(q.q.trim())}%` },
      );
    }
    const order = parseSort(q.sort, IMPORT_SORTS, { column: 's.createdAt', dir: 'DESC' });
    const [rows, total] = await qb
      .orderBy(order.column, order.dir)
      .addOrderBy('s.id', 'ASC')
      .skip(q.skip)
      .take(q.limit)
      .getManyAndCount();
    const ids = rows.map((s) => s.id);
    const counts = ids.length
      ? ((await this.db.query(
          'select import_id, count(*)::int as n from stock_import_items where import_id = any($1) group by import_id',
          [ids],
        )) as { import_id: string; n: number }[])
      : [];
    const countMap = new Map(counts.map((c) => [c.import_id, c.n]));
    return toPage(
      rows.map((s) => ({
        id: s.id,
        supplierName: s.supplierName,
        note: s.note,
        totalCost: s.totalCost,
        itemCount: countMap.get(s.id) ?? 0,
        createdByName: s.createdBy?.fullName ?? null,
        createdAt: s.createdAt,
      })),
      total,
      q,
    );
  }

  async importDetail(id: string) {
    const s = await this.db.getRepository(StockImport).findOne({
      where: { id },
      relations: { createdBy: true, items: { book: true } },
      // Phiếu cũ có thể chứa sách đã xóa mềm.
      withDeleted: true,
    });
    if (!s) throw new NotFoundException('Không tìm thấy phiếu nhập');
    return {
      id: s.id,
      supplierName: s.supplierName,
      note: s.note,
      totalCost: s.totalCost,
      itemCount: s.items.length,
      createdByName: s.createdBy?.fullName ?? null,
      createdAt: s.createdAt,
      items: s.items
        .map((i) => ({
          bookId: i.bookId,
          title: i.book.title,
          quantity: i.quantity,
          unitCost: i.unitCost,
        }))
        .sort((a, b) => a.title.localeCompare(b.title, 'vi')),
    };
  }

  /** Nhãn đọc được cho `ref_id`: mã đơn (kể cả qua yêu cầu trả) hoặc nhà cung cấp của phiếu nhập. */
  private async refLabels(rows: StockMovement[]): Promise<Map<string, string>> {
    const ids = (type: StockMovementRefType) =>
      rows.filter((m) => m.refType === type && m.refId).map((m) => m.refId);
    const found = (await this.db.query(
      `select id, code as label from orders where id = any($1::uuid[])
       union all
       select r.id, o.code from return_requests r join orders o on o.id = r.order_id where r.id = any($2::uuid[])
       union all
       select id, supplier_name from stock_imports where id = any($3::uuid[])`,
      [ids(StockMovementRefType.Order), ids(StockMovementRefType.Return), ids(StockMovementRefType.Import)],
    )) as { id: string; label: string | null }[];
    return new Map(found.flatMap((r) => (r.label ? [[r.id, r.label] as [string, string]] : [])));
  }

  /**
   * Cộng (hoặc trừ, `delta` âm) tồn của một sách chưa xóa; trả tồn mới, null nếu không dòng nào đổi.
   * Bọc UPDATE trong CTE vì `em.query` với UPDATE trả `[rows, rowCount]`, còn SELECT trả thẳng `rows`.
   */
  private async addStock(em: EntityManager, bookId: string, delta: number): Promise<number | null> {
    const rows = (await em.query(
      `with moved as (
         update books set stock = stock + $1::int
         where id = $2 and deleted_at is null and stock + $1::int >= 0
         returning stock
       ) select stock from moved`,
      [delta, bookId],
    )) as { stock: number }[];
    return rows.length ? rows[0].stock : null;
  }

  /** Tác giả/danh mục của các sách trong trang (một truy vấn mỗi loại). */
  private async loadLinks(bookIds: string[]) {
    const authors = new Map<string, Ref[]>();
    const categories = new Map<string, Ref[]>();
    if (!bookIds.length) return { authors, categories };
    const load = async (target: Map<string, Ref[]>, sql: string) => {
      const rows = (await this.db.query(sql, [bookIds])) as (Ref & { book_id: string })[];
      for (const { book_id, id, name } of rows) {
        target.set(book_id, [...(target.get(book_id) ?? []), { id, name }]);
      }
    };
    await Promise.all([
      load(
        authors,
        `select ba.book_id, a.id, a.name from book_authors ba join authors a on a.id = ba.author_id
         where ba.book_id = any($1::uuid[]) order by ba.sort_order, a.name`,
      ),
      load(
        categories,
        `select bc.book_id, c.id, c.name from book_categories bc join categories c on c.id = bc.category_id
         where bc.book_id = any($1::uuid[]) order by c.name`,
      ),
    ]);
    return { authors, categories };
  }

  private toRow(
    b: Book,
    links: { authors: Map<string, Ref[]>; categories: Map<string, Ref[]> },
    lowStockThreshold: number,
  ) {
    return {
      bookId: b.id,
      title: b.title,
      slug: b.slug,
      coverUrl: b.coverUrl,
      status: b.status,
      stock: b.stock,
      soldCount: b.soldCount,
      price: b.price,
      salePrice: b.salePrice,
      authors: links.authors.get(b.id) ?? [],
      categories: links.categories.get(b.id) ?? [],
      lowStockThreshold,
      updatedAt: b.updatedAt,
    };
  }
}
