import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, In, Repository } from 'typeorm';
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
import { escapeLike } from '../admin.util';
import { AdjustStockDto, AdminInventoryQueryDto, CreateStockImportDto } from './admin-inventory.dto';

const INVENTORY_SORTS = { stock: 'b.stock', title: 'b.title', updated: 'b.updatedAt' };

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
              count(*) filter (where stock > 0 and stock <= $1)::int as low_stock,
              count(*) filter (where stock = 0)::int as out_of_stock
       from books where deleted_at is null`,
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
      qb.andWhere('public.f_unaccent(b.title) ILIKE public.f_unaccent(:kw)', {
        kw: `%${escapeLike(q.q.trim())}%`,
      });
    }
    if (q.stockState === 'out') qb.andWhere('b.stock = 0');
    if (q.stockState === 'low') qb.andWhere('b.stock > 0 and b.stock <= :threshold', { threshold });
    if (q.stockState === 'in') qb.andWhere('b.stock > :threshold', { threshold });

    const order = parseSort(q.sort, INVENTORY_SORTS, { column: 'b.stock', dir: 'ASC' });
    qb.orderBy(order.column, order.dir).addOrderBy('b.id', 'ASC').skip(q.skip).take(q.limit);
    const [rows, total] = await qb.getManyAndCount();
    return toPage(rows.map((b) => this.toRow(b)), total, q);
  }

  async adjust(bookId: string, dto: AdjustStockDto, adminId: string) {
    if (dto.type !== 'set' && dto.quantity < 1) {
      throw validationError('quantity', 'quantity phải ≥ 1');
    }
    return this.db.transaction(async (em) => {
      let stockAfter: number;
      let delta: number;
      if (dto.type === 'increase') {
        const rows = (await em.query(
          'update books set stock = stock + $1 where id = $2 and deleted_at is null returning stock',
          [dto.quantity, bookId],
        )) as { stock: number }[];
        if (!rows.length) throw new NotFoundException('Không tìm thấy sách');
        delta = dto.quantity;
        stockAfter = rows[0].stock;
      } else if (dto.type === 'decrease') {
        const rows = (await em.query(
          'update books set stock = stock - $1 where id = $2 and deleted_at is null and stock >= $1 returning stock',
          [dto.quantity, bookId],
        )) as { stock: number }[];
        if (!rows.length) {
          const exists = await em.getRepository(Book).existsBy({ id: bookId });
          if (!exists) throw new NotFoundException('Không tìm thấy sách');
          throw validationError('quantity', 'Không đủ tồn để trừ');
        }
        delta = -dto.quantity;
        stockAfter = rows[0].stock;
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
      return { bookId, stock: stockAfter };
    });
  }

  async movements(bookId: string, q: { page: number; limit: number; skip: number }) {
    if (!(await this.books.existsBy({ id: bookId }))) {
      throw new NotFoundException('Không tìm thấy sách');
    }
    const [rows, total] = await this.db
      .getRepository(StockMovement)
      .createQueryBuilder('m')
      .leftJoinAndSelect('m.createdBy', 'u')
      .where('m.bookId = :bookId', { bookId })
      .orderBy('m.createdAt', 'DESC')
      .addOrderBy('m.id', 'DESC')
      .skip(q.skip)
      .take(q.limit)
      .getManyAndCount();
    return toPage(
      rows.map((m) => ({
        id: m.id,
        type: m.type,
        quantity: m.quantity,
        stockAfter: m.stockAfter,
        refType: m.refType,
        refId: m.refId,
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
    return this.db.transaction(async (em) => {
      const found = await em.getRepository(Book).find({ where: { id: In(bookIds) } });
      if (found.length !== bookIds.length) {
        throw validationError('items', 'Có bookId không tồn tại hoặc đã bị xóa');
      }
      const totalCost = dto.items.reduce((s, i) => s + i.quantity * i.unitCost, 0);
      const stockImport = await em.getRepository(StockImport).save({
        supplierName: dto.supplierName ?? null,
        note: dto.note ?? null,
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
      for (const item of dto.items) {
        const rows = (await em.query(
          'update books set stock = stock + $1 where id = $2 returning stock',
          [item.quantity, item.bookId],
        )) as { stock: number }[];
        await em.getRepository(StockMovement).insert({
          bookId: item.bookId,
          type: StockMovementType.Import,
          quantity: item.quantity,
          stockAfter: rows[0].stock,
          refType: StockMovementRefType.Import,
          refId: stockImport.id,
          createdById: adminId,
        });
      }
      return stockImport.id;
    });
  }

  async listImports(q: { page: number; limit: number; skip: number }) {
    const [rows, total] = await this.db
      .getRepository(StockImport)
      .createQueryBuilder('s')
      .leftJoinAndSelect('s.createdBy', 'u')
      .orderBy('s.createdAt', 'DESC')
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
      items: s.items.map((i) => ({
        bookId: i.bookId,
        title: i.book.title,
        quantity: i.quantity,
        unitCost: i.unitCost,
      })),
    };
  }

  private toRow(b: Book) {
    return {
      bookId: b.id,
      title: b.title,
      slug: b.slug,
      coverUrl: b.coverUrl,
      status: b.status,
      stock: b.stock,
      soldCount: b.soldCount,
      updatedAt: b.updatedAt,
    };
  }
}
