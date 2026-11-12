import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, EntityManager, In, Repository } from 'typeorm';
import { toPage } from '../../common/dto/page.dto';
import { parseSort } from '../../common/dto/sort';
import { validationError } from '../../common/errors';
import {
  Author,
  Book,
  BookAuthor,
  BookCategory,
  BookImage,
  BookStatus,
  Category,
  Publisher,
  StockMovement,
  StockMovementRefType,
  StockMovementType,
} from '../../entities';
import { escapeLike, slugify } from '../admin.util';
import {
  AdminBookQueryDto,
  BulkBookActionDto,
  CreateBookDto,
  SaveBookDto,
} from './admin-books.dto';

const BOOK_SORTS = {
  created: 'b.createdAt',
  updated: 'b.updatedAt',
  title: 'b.title',
  price: 'b.price',
  stock: 'b.stock',
  sold: 'b.soldCount',
};

const BULK_STATUS: Record<string, BookStatus> = {
  activate: BookStatus.Active,
  hide: BookStatus.Hidden,
  discontinue: BookStatus.Discontinued,
};

/** A01 — CRUD sách. Tồn kho chỉ đổi qua Inventory API (trừ tồn ban đầu lúc tạo). */
@Injectable()
export class AdminBooksService {
  constructor(
    @InjectRepository(Book) private readonly books: Repository<Book>,
    private readonly db: DataSource,
  ) {}

  async list(q: AdminBookQueryDto) {
    const qb = this.books
      .createQueryBuilder('b')
      .leftJoinAndSelect('b.publisher', 'p');
    if (q.q?.trim()) {
      qb.andWhere('public.f_unaccent(b.title) ILIKE public.f_unaccent(:kw)', {
        kw: `%${escapeLike(q.q.trim())}%`,
      });
    }
    if (q.status) qb.andWhere('b.status = :status', { status: q.status });
    if (q.publisherId) qb.andWhere('b.publisherId = :pid', { pid: q.publisherId });
    if (q.categoryId) {
      qb.andWhere(
        'EXISTS (SELECT 1 FROM book_categories bc WHERE bc.book_id = b.id AND bc.category_id = :cid)',
        { cid: q.categoryId },
      );
    }
    if (q.authorId) {
      qb.andWhere(
        'EXISTS (SELECT 1 FROM book_authors ba WHERE ba.book_id = b.id AND ba.author_id = :aid)',
        { aid: q.authorId },
      );
    }
    if (q.inStock === true) qb.andWhere('b.stock > 0');
    if (q.inStock === false) qb.andWhere('b.stock = 0');

    const order = parseSort(q.sort, BOOK_SORTS, { column: 'b.createdAt', dir: 'DESC' });
    qb.orderBy(order.column, order.dir).addOrderBy('b.id', 'ASC').skip(q.skip).take(q.limit);

    const [rows, total] = await qb.getManyAndCount();
    const links = await this.loadLinks(rows.map((b) => b.id));
    return toPage(rows.map((b) => this.toRow(b, links)), total, q);
  }

  async detail(id: string) {
    const b = await this.books.findOne({ where: { id }, relations: { publisher: true } });
    if (!b) throw new NotFoundException('Không tìm thấy sách');
    const links = await this.loadLinks([b.id]);
    const images = await this.db.getRepository(BookImage).find({
      where: { bookId: b.id },
      order: { sortOrder: 'ASC' },
    });
    return {
      ...this.toRow(b, links),
      description: b.description,
      pageCount: b.pageCount,
      publishYear: b.publishYear,
      language: b.language,
      favoriteCount: b.favoriteCount,
      viewCount: b.viewCount,
      imageUrls: images.map((i) => i.url),
    };
  }

  async create(dto: CreateBookDto, adminId: string) {
    this.checkPrices(dto);
    return this.db.transaction(async (em) => {
      await this.checkRefs(em, dto);
      const slug = await this.resolveSlug(em, dto.slug, dto.title);
      const book = await em.getRepository(Book).save({
        title: dto.title,
        slug,
        description: dto.description ?? null,
        price: dto.price,
        salePrice: dto.salePrice ?? null,
        coverUrl: dto.coverUrl ?? null,
        publisherId: dto.publisherId ?? null,
        pageCount: dto.pageCount ?? null,
        publishYear: dto.publishYear ?? null,
        language: dto.language ?? 'vi',
        status: dto.status ?? BookStatus.Active,
        stock: dto.initialStock ?? 0,
      });
      await this.saveLinks(em, book.id, dto);
      if (dto.initialStock) {
        await em.getRepository(StockMovement).insert({
          bookId: book.id,
          type: StockMovementType.Adjustment,
          quantity: dto.initialStock,
          stockAfter: dto.initialStock,
          refType: StockMovementRefType.Manual,
          note: 'Tồn kho ban đầu khi tạo sách',
          createdById: adminId,
        });
      }
      return book.id;
    });
  }

  async update(id: string, dto: SaveBookDto) {
    this.checkPrices(dto);
    return this.db.transaction(async (em) => {
      const book = await em.getRepository(Book).findOneBy({ id });
      if (!book) throw new NotFoundException('Không tìm thấy sách');
      await this.checkRefs(em, dto);
      const slug =
        dto.slug && dto.slug !== book.slug
          ? await this.resolveSlug(em, dto.slug, dto.title, id)
          : book.slug;
      await em.getRepository(Book).update(id, {
        title: dto.title,
        slug,
        description: dto.description ?? null,
        price: dto.price,
        salePrice: dto.salePrice ?? null,
        coverUrl: dto.coverUrl ?? null,
        publisherId: dto.publisherId ?? null,
        pageCount: dto.pageCount ?? null,
        publishYear: dto.publishYear ?? null,
        language: dto.language ?? book.language,
        status: dto.status ?? book.status,
        // stock không đổi ở đây — dùng API Inventory.
      });
      await this.saveLinks(em, id, dto);
    });
  }

  /** Xóa mềm: sách biến mất khỏi shop và danh sách admin; đơn cũ giữ snapshot nên không ảnh hưởng. */
  async remove(id: string) {
    const r = await this.books.softDelete({ id });
    if (!r.affected) throw new NotFoundException('Không tìm thấy sách');
  }

  async bulkAction(dto: BulkBookActionDto) {
    const failed: { id: string; reason: string }[] = [];
    let succeeded = 0;
    for (const id of [...new Set(dto.ids)]) {
      try {
        if (dto.action === 'delete') {
          await this.remove(id);
        } else {
          const r = await this.books.update({ id }, { status: BULK_STATUS[dto.action] });
          if (!r.affected) throw new NotFoundException('Không tìm thấy sách');
        }
        succeeded += 1;
      } catch (e) {
        failed.push({ id, reason: e instanceof Error ? e.message : 'Lỗi không xác định' });
      }
    }
    return { succeeded, failed };
  }

  // ---------- helpers ----------

  private checkPrices(dto: SaveBookDto) {
    if (dto.salePrice != null && dto.salePrice > dto.price) {
      throw validationError('salePrice', 'Giá khuyến mãi phải nhỏ hơn hoặc bằng giá gốc');
    }
  }

  private async checkRefs(em: EntityManager, dto: SaveBookDto) {
    if (dto.publisherId) {
      const ok = await em.getRepository(Publisher).existsBy({ id: dto.publisherId });
      if (!ok) throw validationError('publisherId', 'Nhà xuất bản không tồn tại');
    }
    for (const [field, repo, ids] of [
      ['authorIds', Author, dto.authorIds],
      ['categoryIds', Category, dto.categoryIds],
    ] as const) {
      if (!ids?.length) continue;
      if (new Set(ids).size !== ids.length) throw validationError(field, 'Id bị lặp');
      const found = await em.getRepository(repo).countBy({ id: In(ids) });
      if (found !== ids.length) throw validationError(field, 'Có id không tồn tại');
    }
  }

  private async resolveSlug(
    em: EntityManager,
    explicit: string | undefined,
    title: string,
    excludeId?: string,
  ) {
    const taken = async (slug: string) => {
      const b = await em
        .getRepository(Book)
        .findOne({ where: { slug }, withDeleted: true });
      return !!b && b.id !== excludeId;
    };
    if (explicit) {
      if (await taken(explicit)) throw new ConflictException('Slug đã tồn tại');
      return explicit;
    }
    const base = slugify(title) || 'sach';
    if (!(await taken(base))) return base;
    for (let n = 2; n < 50; n += 1) {
      if (!(await taken(`${base}-${n}`))) return `${base}-${n}`;
    }
    return `${base}-${Date.now()}`;
  }

  private async saveLinks(em: EntityManager, bookId: string, dto: SaveBookDto) {
    if (dto.authorIds) {
      await em.getRepository(BookAuthor).delete({ bookId });
      await em.getRepository(BookAuthor).insert(
        dto.authorIds.map((authorId, i) => ({ bookId, authorId, sortOrder: i })),
      );
    }
    if (dto.categoryIds) {
      await em.getRepository(BookCategory).delete({ bookId });
      await em
        .getRepository(BookCategory)
        .insert(dto.categoryIds.map((categoryId) => ({ bookId, categoryId })));
    }
    if (dto.imageUrls) {
      await em.getRepository(BookImage).delete({ bookId });
      await em
        .getRepository(BookImage)
        .insert(dto.imageUrls.map((url, i) => ({ bookId, url, sortOrder: i })));
    }
  }

  private async loadLinks(bookIds: string[]) {
    if (!bookIds.length) {
      return { authors: new Map<string, Author[]>(), categories: new Map<string, Category[]>() };
    }
    const bas = await this.db.getRepository(BookAuthor).find({
      where: { bookId: In(bookIds) },
      relations: { author: true },
      order: { sortOrder: 'ASC' },
    });
    const bcs = await this.db.getRepository(BookCategory).find({
      where: { bookId: In(bookIds) },
      relations: { category: true },
    });
    const authors = new Map<string, Author[]>();
    for (const ba of bas) {
      authors.set(ba.bookId, [...(authors.get(ba.bookId) ?? []), ba.author]);
    }
    const categories = new Map<string, Category[]>();
    for (const bc of bcs) {
      categories.set(bc.bookId, [...(categories.get(bc.bookId) ?? []), bc.category]);
    }
    return { authors, categories };
  }

  private toRow(
    b: Book,
    links: { authors: Map<string, Author[]>; categories: Map<string, Category[]> },
  ) {
    const brief = (v: { id: string; name: string; slug: string }) => ({
      id: v.id,
      name: v.name,
      slug: v.slug,
    });
    return {
      id: b.id,
      title: b.title,
      slug: b.slug,
      price: b.price,
      salePrice: b.salePrice,
      coverUrl: b.coverUrl,
      status: b.status,
      stock: b.stock,
      soldCount: b.soldCount,
      ratingAvg: b.ratingAvg,
      ratingCount: b.ratingCount,
      publisher: b.publisher ? brief(b.publisher) : null,
      authors: (links.authors.get(b.id) ?? []).map(brief),
      categories: (links.categories.get(b.id) ?? []).map(brief),
      createdAt: b.createdAt,
      updatedAt: b.updatedAt,
    };
  }
}
