import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { DataSource, EntityManager, type ObjectType, type SelectQueryBuilder } from 'typeorm';
import { toPage } from '../../common/dto/page.dto';
import { parseSort, type SortOrder } from '../../common/dto/sort';
import { validationError } from '../../common/errors';
import { Author, BookStatus, Category, Publisher } from '../../entities';
import { escapeLike, slugify } from '../admin.util';
import {
  CategoryQueryDto,
  SaveAuthorDto,
  SaveCategoryDto,
  SavePublisherDto,
  TaxonomyQueryDto,
} from './admin-taxonomy.dto';

/** `books` sắp theo số sách (cột tính `book_count` của truy vấn danh sách). */
const SORTS = { name: 'd.name', created: 'd.createdAt', updated: 'd.updatedAt', books: 'book_count' };
/** Chỉ danh mục có `sort_order` (thứ tự hiển thị trong shop). */
const CATEGORY_SORTS = { ...SORTS, order: 'd.sortOrder' };

type Kind = 'category' | 'author' | 'publisher';

const TABLE: Record<Kind, string> = {
  category: 'categories',
  author: 'authors',
  publisher: 'publishers',
};

/**
 * Số sách CHƯA bị xóa mềm gắn với một bản ghi (`a` là alias của bảng đang xét).
 * Dùng cho cột `bookCount`, sắp xếp theo số sách và chặn xóa: sách đã xóa mềm không được tính.
 */
const BOOK_COUNT_SQL: Record<Kind, (a: string) => string> = {
  category: (a) =>
    `(select count(*)::int from book_categories bc join books b on b.id = bc.book_id and b.deleted_at is null where bc.category_id = ${a}.id)`,
  author: (a) =>
    `(select count(*)::int from book_authors ba join books b on b.id = ba.book_id and b.deleted_at is null where ba.author_id = ${a}.id)`,
  publisher: (a) =>
    `(select count(*)::int from books b where b.publisher_id = ${a}.id and b.deleted_at is null)`,
};

/** Bản chụp trước khi sửa/xóa, ghi vào `audit_logs.old_values` (A04). */
type Snapshot = Record<string, unknown>;

/** A01 — CRUD danh mục / tác giả / NXB. Không có cột trạng thái: chỉ tạo, sửa, xóa (chặn khi còn sách). */
@Injectable()
export class AdminTaxonomyService {
  constructor(private readonly db: DataSource) {}

  // ---------- categories ----------

  async listCategories(q: CategoryQueryDto) {
    const qb = this.db
      .getRepository(Category)
      .createQueryBuilder('d')
      .leftJoinAndSelect('d.parent', 'parent')
      .addSelect(BOOK_COUNT_SQL.category('d'), 'book_count');
    this.applyNameFilter(qb, q.q);
    if (q.level === 'top') qb.andWhere('d.parentId IS NULL');
    if (q.level === 'sub') qb.andWhere('d.parentId IS NOT NULL');
    const { rows, total } = await this.listWithCounts(qb, q, { column: 'd.sortOrder', dir: 'ASC' }, 'd.name', CATEGORY_SORTS);
    return toPage(
      rows.map(({ entity, bookCount }) => this.toCategoryRow(entity, bookCount)),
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
    return this.toCategoryRow(c, await this.bookCountOf('category', id));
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

  /** Trả về bản chụp TRƯỚC khi sửa (controller ghi vào audit `old_values`). */
  async updateCategory(id: string, dto: SaveCategoryDto): Promise<Snapshot> {
    return this.db.transaction(async (em) => {
      const c = await em.getRepository(Category).findOneBy({ id });
      if (!c) throw new NotFoundException('Không tìm thấy danh mục');
      const before = this.categorySnapshot(c);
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
      return before;
    });
  }

  /** Khóa dòng danh mục rồi mới kiểm tra con/sách: sách gắn thêm cùng lúc phải đợi, không mất liên kết do CASCADE. */
  async deleteCategory(id: string): Promise<Snapshot> {
    return this.db.transaction(async (em) => {
      const c = await this.lockRow(em, Category, 'category', id, 'Không tìm thấy danh mục');
      if (await em.getRepository(Category).existsBy({ parentId: id })) {
        throw new ConflictException('Danh mục còn danh mục con, không xóa được');
      }
      if ((await this.bookCountOf('category', id, em)) > 0) {
        throw new ConflictException('Danh mục còn sách, không xóa được');
      }
      await em.getRepository(Category).delete(id);
      return this.categorySnapshot(c);
    });
  }

  /** Xóa danh mục con trước: chọn cả cha lẫn con thì cha mới xóa được. */
  async bulkDeleteCategories(ids: string[]) {
    const children = (await this.db.query(
      'select id from categories where id = any($1::uuid[]) and parent_id is not null',
      [ids],
    )) as { id: string }[];
    const first = new Set(children.map((c) => c.id));
    const ordered = [...ids].sort((a, b) => Number(first.has(b)) - Number(first.has(a)));
    return this.bulkDelete(ordered, (id) => this.deleteCategory(id));
  }

  // ---------- authors ----------

  async listAuthors(q: TaxonomyQueryDto) {
    const qb = this.db
      .getRepository(Author)
      .createQueryBuilder('d')
      .addSelect(BOOK_COUNT_SQL.author('d'), 'book_count');
    this.applyNameFilter(qb, q.q);
    const { rows, total } = await this.listWithCounts(qb, q, { column: 'd.name', dir: 'ASC' }, 'd.id');
    return toPage(
      rows.map(({ entity, bookCount }) => ({
        ...this.pick(entity, bookCount),
        bio: entity.bio,
        avatarUrl: entity.avatarUrl,
      })),
      total,
      q,
    );
  }

  async authorDetail(id: string) {
    const a = await this.db.getRepository(Author).findOneBy({ id });
    if (!a) throw new NotFoundException('Không tìm thấy tác giả');
    return {
      ...this.pick(a, await this.bookCountOf('author', id)),
      bio: a.bio,
      avatarUrl: a.avatarUrl,
    };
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

  async updateAuthor(id: string, dto: SaveAuthorDto): Promise<Snapshot> {
    return this.db.transaction(async (em) => {
      const a = await em.getRepository(Author).findOneBy({ id });
      if (!a) throw new NotFoundException('Không tìm thấy tác giả');
      const before = this.authorSnapshot(a);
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
      return before;
    });
  }

  async deleteAuthor(id: string): Promise<Snapshot> {
    return this.db.transaction(async (em) => {
      const a = await this.lockRow(em, Author, 'author', id, 'Không tìm thấy tác giả');
      if ((await this.bookCountOf('author', id, em)) > 0) {
        throw new ConflictException('Tác giả còn sách, không xóa được');
      }
      await em.getRepository(Author).delete(id);
      return this.authorSnapshot(a);
    });
  }

  async bulkDeleteAuthors(ids: string[]) {
    return this.bulkDelete(ids, (id) => this.deleteAuthor(id));
  }

  // ---------- publishers ----------

  async listPublishers(q: TaxonomyQueryDto) {
    const qb = this.db
      .getRepository(Publisher)
      .createQueryBuilder('d')
      .addSelect(BOOK_COUNT_SQL.publisher('d'), 'book_count');
    this.applyNameFilter(qb, q.q);
    const { rows, total } = await this.listWithCounts(qb, q, { column: 'd.name', dir: 'ASC' }, 'd.id');
    return toPage(
      rows.map(({ entity, bookCount }) => this.pick(entity, bookCount)),
      total,
      q,
    );
  }

  async publisherDetail(id: string) {
    const p = await this.db.getRepository(Publisher).findOneBy({ id });
    if (!p) throw new NotFoundException('Không tìm thấy nhà xuất bản');
    return this.pick(p, await this.bookCountOf('publisher', id));
  }

  async createPublisher(dto: SavePublisherDto) {
    return this.db.transaction(async (em) => {
      const slug = await this.resolveSlug(em, Publisher, dto.slug, dto.name);
      const p = await em.getRepository(Publisher).save({ name: dto.name, slug });
      return p.id;
    });
  }

  async updatePublisher(id: string, dto: SavePublisherDto): Promise<Snapshot> {
    return this.db.transaction(async (em) => {
      const p = await em.getRepository(Publisher).findOneBy({ id });
      if (!p) throw new NotFoundException('Không tìm thấy nhà xuất bản');
      const before = this.publisherSnapshot(p);
      const slug =
        dto.slug && dto.slug !== p.slug
          ? await this.resolveSlug(em, Publisher, dto.slug, dto.name, id)
          : p.slug;
      await em.getRepository(Publisher).update(id, { name: dto.name, slug });
      return before;
    });
  }

  async deletePublisher(id: string): Promise<Snapshot> {
    return this.db.transaction(async (em) => {
      const p = await this.lockRow(em, Publisher, 'publisher', id, 'Không tìm thấy nhà xuất bản');
      if ((await this.bookCountOf('publisher', id, em)) > 0) {
        throw new ConflictException('Nhà xuất bản còn sách, không xóa được');
      }
      await em.getRepository(Publisher).delete(id);
      return this.publisherSnapshot(p);
    });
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

  /** Xóa lần lượt, gom lỗi từng id; `deleted` mang bản chụp để controller ghi audit có `old_values`. */
  private async bulkDelete(ids: string[], remove: (id: string) => Promise<Snapshot>) {
    const failed: { id: string; reason: string }[] = [];
    const deleted: { id: string; before: Snapshot }[] = [];
    for (const id of ids) {
      try {
        deleted.push({ id, before: await remove(id) });
      } catch (error) {
        failed.push({ id, reason: error instanceof Error ? error.message : 'Không thể xóa bản ghi' });
      }
    }
    return { succeeded: deleted.length, failed, deleted };
  }

  /**
   * Chạy truy vấn danh sách đã gắn cột `book_count`: đếm tổng, sắp xếp (kể cả theo số sách), phân trang.
   * Dùng offset/limit (không skip/take) vì sắp xếp theo cột tính cần SQL phẳng.
   */
  private async listWithCounts<E extends object>(
    qb: SelectQueryBuilder<E>,
    q: TaxonomyQueryDto,
    fallback: SortOrder,
    tieBreaker: string,
    sorts: Record<string, string> = SORTS,
  ) {
    const total = await qb.getCount();
    const order = parseSort(q.sort, sorts, fallback);
    qb.orderBy(order.column, order.dir).addOrderBy(tieBreaker, 'ASC').offset(q.skip).limit(q.limit);
    const { entities, raw } = await qb.getRawAndEntities();
    const rows = entities.map((entity, index) => ({
      entity,
      bookCount: Number((raw[index] as { book_count?: string | number }).book_count ?? 0),
    }));
    return { rows, total };
  }

  /** Số sách chưa xóa mềm gắn với một bản ghi (xem BOOK_COUNT_SQL). */
  private async bookCountOf(kind: Kind, id: string, em?: EntityManager): Promise<number> {
    const rows = (await (em ?? this.db).query(
      `select ${BOOK_COUNT_SQL[kind]('t')} as n from ${TABLE[kind]} t where t.id = $1`,
      [id],
    )) as { n: number }[];
    return rows[0]?.n ?? 0;
  }

  /** `SELECT … FOR UPDATE` dòng cần xóa: giữ khóa tới hết transaction để kiểm tra và xóa không bị xen ngang. */
  private async lockRow<T extends { id: string }>(
    em: EntityManager,
    entity: ObjectType<T>,
    kind: Kind,
    id: string,
    notFound: string,
  ): Promise<T> {
    const locked = (await em.query(`select id from ${TABLE[kind]} where id = $1 for update`, [id])) as unknown[];
    const row = locked.length ? await em.getRepository(entity).findOne({ where: { id } as never }) : null;
    if (!row) throw new NotFoundException(notFound);
    return row;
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

  private categorySnapshot(c: Category): Snapshot {
    return { name: c.name, slug: c.slug, parentId: c.parentId, sortOrder: c.sortOrder };
  }

  private authorSnapshot(a: Author): Snapshot {
    return { name: a.name, slug: a.slug, bio: a.bio, avatarUrl: a.avatarUrl };
  }

  private publisherSnapshot(p: Publisher): Snapshot {
    return { name: p.name, slug: p.slug };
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
