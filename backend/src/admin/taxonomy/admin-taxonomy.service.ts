import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { DataSource, EntityManager, type ObjectType } from 'typeorm';
import { toPage } from '../../common/dto/page.dto';
import { parseSort } from '../../common/dto/sort';
import { validationError } from '../../common/errors';
import { Author, BookStatus, Category, Publisher } from '../../entities';
import { escapeLike, slugify } from '../admin.util';
import {
  SaveAuthorDto,
  SaveCategoryDto,
  SavePublisherDto,
  TaxonomyQueryDto,
} from './admin-taxonomy.dto';

const SORTS = { name: 'd.name', created: 'd.createdAt' };

/** A01 — CRUD danh mục / tác giả / NXB. Không có cột trạng thái: chỉ tạo, sửa, xóa (chặn khi còn sách). */
@Injectable()
export class AdminTaxonomyService {
  constructor(private readonly db: DataSource) {}

  // ---------- categories ----------

  async listCategories(q: TaxonomyQueryDto) {
    const qb = this.db
      .getRepository(Category)
      .createQueryBuilder('d')
      .leftJoinAndSelect('d.parent', 'parent');
    this.applyNameFilter(qb, q.q);
    const order = parseSort(q.sort, SORTS, { column: 'd.sortOrder', dir: 'ASC' });
    qb.orderBy(order.column, order.dir).addOrderBy('d.name', 'ASC').skip(q.skip).take(q.limit);
    const [rows, total] = await qb.getManyAndCount();
    const counts = await this.bookCounts(
      'book_categories',
      'category_id',
      rows.map((c) => c.id),
    );
    return toPage(
      rows.map((c) => this.toCategoryRow(c, counts.get(c.id) ?? 0)),
      total,
      q,
    );
  }

  async categoryDetail(id: string) {
    const c = await this.db.getRepository(Category).findOne({
      where: { id },
      relations: { parent: true },
    });
    if (!c) throw new NotFoundException('Không tìm thấy danh mục');
    const bookCount = await this.db.query(
      'select count(*)::int as n from book_categories where category_id = $1',
      [id],
    );
    return { ...this.toCategoryRow(c, 0), bookCount: bookCount[0].n as number };
  }

  async createCategory(dto: SaveCategoryDto) {
    return this.db.transaction(async (em) => {
      await this.checkParent(em, dto.parentId ?? null, undefined);
      const slug = await this.resolveSlug(em, Category, dto.slug, dto.name);
      const c = await em.getRepository(Category).save({
        name: dto.name,
        slug,
        parentId: dto.parentId ?? null,
        sortOrder: dto.sortOrder ?? 0,
      });
      return c.id;
    });
  }

  async updateCategory(id: string, dto: SaveCategoryDto) {
    await this.db.transaction(async (em) => {
      const c = await em.getRepository(Category).findOneBy({ id });
      if (!c) throw new NotFoundException('Không tìm thấy danh mục');
      await this.checkParent(em, dto.parentId ?? null, id);
      const slug =
        dto.slug && dto.slug !== c.slug
          ? await this.resolveSlug(em, Category, dto.slug, dto.name, id)
          : c.slug;
      await em.getRepository(Category).update(id, {
        name: dto.name,
        slug,
        parentId: dto.parentId ?? null,
        sortOrder: dto.sortOrder ?? c.sortOrder,
      });
    });
  }

  async deleteCategory(id: string) {
    const repo = this.db.getRepository(Category);
    const c = await repo.findOneBy({ id });
    if (!c) throw new NotFoundException('Không tìm thấy danh mục');
    if (await repo.existsBy({ parentId: id })) {
      throw new ConflictException('Danh mục còn danh mục con, không xóa được');
    }
    const [{ n }] = (await this.db.query(
      'select count(*)::int as n from book_categories where category_id = $1',
      [id],
    )) as [{ n: number }];
    if (n > 0) throw new ConflictException('Danh mục còn sách, không xóa được');
    await repo.delete(id);
  }

  async bulkDeleteCategories(ids: string[]) {
    return this.bulkDelete(ids, (id) => this.deleteCategory(id));
  }

  // ---------- authors ----------

  async listAuthors(q: TaxonomyQueryDto) {
    const qb = this.db.getRepository(Author).createQueryBuilder('d');
    this.applyNameFilter(qb, q.q);
    const order = parseSort(q.sort, SORTS, { column: 'd.name', dir: 'ASC' });
    qb.orderBy(order.column, order.dir).addOrderBy('d.id', 'ASC').skip(q.skip).take(q.limit);
    const [rows, total] = await qb.getManyAndCount();
    const counts = await this.bookCounts(
      'book_authors',
      'author_id',
      rows.map((a) => a.id),
    );
    return toPage(
      rows.map((a) => ({
        ...this.pick(a, counts.get(a.id) ?? 0),
        bio: a.bio,
        avatarUrl: a.avatarUrl,
      })),
      total,
      q,
    );
  }

  async authorDetail(id: string) {
    const a = await this.db.getRepository(Author).findOneBy({ id });
    if (!a) throw new NotFoundException('Không tìm thấy tác giả');
    const [{ n }] = (await this.db.query(
      'select count(*)::int as n from book_authors where author_id = $1',
      [id],
    )) as [{ n: number }];
    return { ...this.pick(a, 0), bio: a.bio, avatarUrl: a.avatarUrl, bookCount: n };
  }

  async createAuthor(dto: SaveAuthorDto) {
    return this.db.transaction(async (em) => {
      const slug = await this.resolveSlug(em, Author, dto.slug, dto.name);
      const a = await em.getRepository(Author).save({
        name: dto.name,
        slug,
        bio: dto.bio ?? null,
        avatarUrl: dto.avatarUrl ?? null,
      });
      return a.id;
    });
  }

  async updateAuthor(id: string, dto: SaveAuthorDto) {
    await this.db.transaction(async (em) => {
      const a = await em.getRepository(Author).findOneBy({ id });
      if (!a) throw new NotFoundException('Không tìm thấy tác giả');
      const slug =
        dto.slug && dto.slug !== a.slug
          ? await this.resolveSlug(em, Author, dto.slug, dto.name, id)
          : a.slug;
      await em.getRepository(Author).update(id, {
        name: dto.name,
        slug,
        bio: dto.bio ?? null,
        avatarUrl: dto.avatarUrl ?? null,
      });
    });
  }

  async deleteAuthor(id: string) {
    const repo = this.db.getRepository(Author);
    if (!(await repo.existsBy({ id }))) throw new NotFoundException('Không tìm thấy tác giả');
    const [{ n }] = (await this.db.query(
      'select count(*)::int as n from book_authors where author_id = $1',
      [id],
    )) as [{ n: number }];
    if (n > 0) throw new ConflictException('Tác giả còn sách, không xóa được');
    await repo.delete(id);
  }

  async bulkDeleteAuthors(ids: string[]) {
    return this.bulkDelete(ids, (id) => this.deleteAuthor(id));
  }

  // ---------- publishers ----------

  async listPublishers(q: TaxonomyQueryDto) {
    const qb = this.db.getRepository(Publisher).createQueryBuilder('d');
    this.applyNameFilter(qb, q.q);
    const order = parseSort(q.sort, SORTS, { column: 'd.name', dir: 'ASC' });
    qb.orderBy(order.column, order.dir).addOrderBy('d.id', 'ASC').skip(q.skip).take(q.limit);
    const [rows, total] = await qb.getManyAndCount();
    const counts = await this.bookCounts(
      'books',
      'publisher_id',
      rows.map((p) => p.id),
      'deleted_at is null',
    );
    return toPage(
      rows.map((p) => this.pick(p, counts.get(p.id) ?? 0)),
      total,
      q,
    );
  }

  async publisherDetail(id: string) {
    const p = await this.db.getRepository(Publisher).findOneBy({ id });
    if (!p) throw new NotFoundException('Không tìm thấy nhà xuất bản');
    const [{ n }] = (await this.db.query(
      'select count(*)::int as n from books where publisher_id = $1 and deleted_at is null',
      [id],
    )) as [{ n: number }];
    return { ...this.pick(p, 0), bookCount: n };
  }

  async createPublisher(dto: SavePublisherDto) {
    return this.db.transaction(async (em) => {
      const slug = await this.resolveSlug(em, Publisher, dto.slug, dto.name);
      const p = await em.getRepository(Publisher).save({ name: dto.name, slug });
      return p.id;
    });
  }

  async updatePublisher(id: string, dto: SavePublisherDto) {
    await this.db.transaction(async (em) => {
      const p = await em.getRepository(Publisher).findOneBy({ id });
      if (!p) throw new NotFoundException('Không tìm thấy nhà xuất bản');
      const slug =
        dto.slug && dto.slug !== p.slug
          ? await this.resolveSlug(em, Publisher, dto.slug, dto.name, id)
          : p.slug;
      await em.getRepository(Publisher).update(id, { name: dto.name, slug });
    });
  }

  async deletePublisher(id: string) {
    const repo = this.db.getRepository(Publisher);
    if (!(await repo.existsBy({ id }))) {
      throw new NotFoundException('Không tìm thấy nhà xuất bản');
    }
    const [{ n }] = (await this.db.query(
      'select count(*)::int as n from books where publisher_id = $1 and deleted_at is null',
      [id],
    )) as [{ n: number }];
    if (n > 0) throw new ConflictException('Nhà xuất bản còn sách, không xóa được');
    await repo.delete(id);
  }

  // ---------- lookups ----------

  /** Dữ liệu cho dropdown form Add/Edit Book. */
  async lookups() {
    const [categories, authors, publishers] = await Promise.all([
      this.db.getRepository(Category).find({ order: { sortOrder: 'ASC', name: 'ASC' } }),
      this.db.getRepository(Author).find({ order: { name: 'ASC' } }),
      this.db.getRepository(Publisher).find({ order: { name: 'ASC' } }),
    ]);
    return {
      categories: categories.map((c) => ({ id: c.id, name: c.name, parentId: c.parentId })),
      authors: authors.map((a) => ({ id: a.id, name: a.name })),
      publishers: publishers.map((p) => ({ id: p.id, name: p.name })),
      bookStatuses: Object.values(BookStatus),
    };
  }

  // ---------- helpers ----------

  private applyNameFilter(
    qb: { andWhere: (sql: string, params: Record<string, string>) => unknown },
    q?: string,
  ) {
    if (q?.trim()) {
      qb.andWhere('public.f_unaccent(d.name) ILIKE public.f_unaccent(:kw)', {
        kw: `%${escapeLike(q.trim())}%`,
      });
    }
  }

  private async bulkDelete(ids: string[], remove: (id: string) => Promise<void>) {
    const failed: { id: string; reason: string }[] = [];
    let succeeded = 0;
    for (const id of ids) {
      try {
        await remove(id);
        succeeded += 1;
      } catch (error) {
        failed.push({ id, reason: error instanceof Error ? error.message : 'Không thể xóa bản ghi' });
      }
    }
    return { succeeded, failed };
  }

  private async checkParent(em: EntityManager, parentId: string | null, selfId?: string) {
    if (!parentId) return;
    if (selfId && parentId === selfId) {
      throw validationError('parentId', 'Danh mục không thể là cha của chính nó');
    }
    const parent = await em.getRepository(Category).findOneBy({ id: parentId });
    if (!parent) throw validationError('parentId', 'Danh mục cha không tồn tại');
    if (parent.parentId) {
      throw validationError('parentId', 'Chỉ hỗ trợ 2 cấp: danh mục cha phải là danh mục gốc');
    }
    if (selfId && (await em.getRepository(Category).existsBy({ parentId: selfId }))) {
      throw validationError('parentId', 'Danh mục đang có danh mục con nên phải là danh mục gốc');
    }
  }

  private async resolveSlug<T extends { id: string; slug: string }>(
    em: EntityManager,
    entity: ObjectType<T>,
    explicit: string | undefined,
    name: string,
    excludeId?: string,
  ) {
    const taken = async (slug: string) => {
      const found = await em
        .getRepository(entity)
        .findOne({ where: { slug } as never });
      return !!found && found.id !== excludeId;
    };
    if (explicit) {
      if (await taken(explicit)) throw new ConflictException('Slug đã tồn tại');
      return explicit;
    }
    const base = slugify(name) || 'muc';
    if (!(await taken(base))) return base;
    for (let n = 2; n < 50; n += 1) {
      if (!(await taken(`${base}-${n}`))) return `${base}-${n}`;
    }
    return `${base}-${Date.now()}`;
  }

  /** Đếm số sách gắn với từng id (danh mục/tác giả/NXB) bằng một truy vấn GROUP BY. */
  private async bookCounts(
    table: string,
    column: string,
    ids: string[],
    extraWhere?: string,
  ): Promise<Map<string, number>> {
    if (!ids.length) return new Map();
    const where = extraWhere ? `${column} = any($1) and ${extraWhere}` : `${column} = any($1)`;
    const rows = (await this.db.query(
      `select ${column} as id, count(*)::int as n from ${table} where ${where} group by ${column}`,
      [ids],
    )) as { id: string; n: number }[];
    return new Map(rows.map((r) => [r.id, r.n]));
  }

  private toCategoryRow(c: Category, bookCount: number) {
    return {
      id: c.id,
      name: c.name,
      slug: c.slug,
      parentId: c.parentId,
      parentName: c.parent?.name ?? null,
      sortOrder: c.sortOrder,
      bookCount,
      createdAt: c.createdAt,
      updatedAt: c.updatedAt,
    };
  }

  private pick(
    v: { id: string; name: string; slug: string; createdAt: Date; updatedAt: Date },
    bookCount: number,
  ) {
    return {
      id: v.id,
      name: v.name,
      slug: v.slug,
      bookCount,
      createdAt: v.createdAt,
      updatedAt: v.updatedAt,
    };
  }
}
