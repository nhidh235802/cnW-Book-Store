import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import {
  Author,
  Book,
  BookStatus,
  Category,
  ContentStatus,
  Favorite,
  Publisher,
  Review,
} from '../entities';
import { toPage } from '../common/dto/page.dto';
import { parseSort } from '../common/dto/sort';
import { validationError } from '../common/errors';
import type { CategoryDto } from './dto/catalog-response.dto';
import {
  BookQueryDto,
  DirectoryQueryDto,
  ReviewQueryDto,
} from './dto/catalog-query.dto';

export const brief = (v: { id: string; name: string; slug: string }) => ({
  id: v.id,
  name: v.name,
  slug: v.slug,
});
const pattern = (q: string) => `%${q.replace(/[\\%_]/g, '\\$&')}%`;
const PRICE = 'COALESCE(b.sale_price, b.price)';

@Injectable()
export class CatalogService {
  constructor(
    @InjectRepository(Book) private readonly books: Repository<Book>,
    @InjectRepository(Category)
    private readonly categories: Repository<Category>,
    @InjectRepository(Author) private readonly authors: Repository<Author>,
    @InjectRepository(Publisher)
    private readonly publishers: Repository<Publisher>,
    @InjectRepository(Favorite)
    private readonly favorites: Repository<Favorite>,
    @InjectRepository(Review) private readonly reviews: Repository<Review>,
  ) {}

  /** EXISTS giữ đúng một dòng/sách khi có nhiều tác giả hoặc danh mục. */
  private filtered(q: BookQueryDto) {
    if (
      q.minPrice !== undefined &&
      q.maxPrice !== undefined &&
      q.minPrice > q.maxPrice
    ) {
      throw validationError(
        'minPrice',
        'Giá tối thiểu không được vượt giá tối đa',
      );
    }
    const qb = this.books
      .createQueryBuilder('b')
      .where('b.status = :active', { active: BookStatus.Active });
    if (q.q)
      qb.andWhere(
        `(public.f_unaccent(b.title) ILIKE public.f_unaccent(:kw)
      OR EXISTS (SELECT 1 FROM book_authors ba JOIN authors a ON a.id = ba.author_id WHERE ba.book_id = b.id AND public.f_unaccent(a.name) ILIKE public.f_unaccent(:kw))
      OR EXISTS (SELECT 1 FROM publishers p WHERE p.id = b.publisher_id AND public.f_unaccent(p.name) ILIKE public.f_unaccent(:kw)))`,
        { kw: pattern(q.q) },
      );
    if (q.categoryId)
      qb.andWhere(
        `EXISTS (SELECT 1 FROM book_categories bc JOIN categories c ON c.id = bc.category_id WHERE bc.book_id = b.id AND (c.id = :categoryId OR c.parent_id = :categoryId))`,
        { categoryId: q.categoryId },
      );
    if (q.authorId)
      qb.andWhere(
        'EXISTS (SELECT 1 FROM book_authors ba WHERE ba.book_id = b.id AND ba.author_id = :authorId)',
        { authorId: q.authorId },
      );
    if (q.publisherId)
      qb.andWhere('b.publisher_id = :publisherId', {
        publisherId: q.publisherId,
      });
    if (q.minPrice !== undefined)
      qb.andWhere(`${PRICE} >= :minPrice`, { minPrice: q.minPrice });
    if (q.maxPrice !== undefined)
      qb.andWhere(`${PRICE} <= :maxPrice`, { maxPrice: q.maxPrice });
    if (q.minRating !== undefined)
      qb.andWhere('b.rating_avg >= :minRating', { minRating: q.minRating });
    if (q.inStock !== undefined)
      qb.andWhere(q.inStock ? 'b.stock > 0' : 'b.stock = 0');
    return qb;
  }

  private async cards(rows: Book[], userId?: string) {
    const liked = new Set(
      userId && rows.length
        ? (
            await this.favorites.findBy({
              userId,
              bookId: In(rows.map((b) => b.id)),
            })
          ).map((f) => f.bookId)
        : [],
    );
    return rows.map((b) => ({
      id: b.id,
      slug: b.slug,
      title: b.title,
      coverUrl: b.coverUrl,
      authors: [...(b.bookAuthors ?? [])]
        .sort(
          (a, c) =>
            a.sortOrder - c.sortOrder || a.authorId.localeCompare(c.authorId),
        )
        .map((a) => brief(a.author)),
      price: b.price,
      salePrice: b.salePrice,
      ratingAvg: b.ratingAvg,
      ratingCount: b.ratingCount,
      favoriteCount: b.favoriteCount,
      stock: b.stock,
      inStock: b.stock > 0,
      ...(userId ? { isFavorited: liked.has(b.id) } : {}),
    }));
  }

  async list(q: BookQueryDto, userId?: string) {
    const order = parseSort(
      q.sort,
      {
        created: 'b.createdAt',
        price: PRICE,
        sold: 'b.soldCount',
        rating: 'b.ratingAvg',
        title: 'b.title',
      },
      { column: 'b.createdAt', dir: 'DESC' },
    );
    const qb = this.filtered(q);
    const total = await qb.getCount();
    // Phân trang ID trước; tải quan hệ sau để LIMIT không cắt mất tác giả.
    const ids = (
      await qb
        .select('b.id')
        .orderBy(order.column, order.dir)
        .addOrderBy('b.id', 'ASC')
        .offset(q.skip)
        .limit(q.limit)
        .getMany()
    ).map((b) => b.id);
    const rows = ids.length
      ? await this.books.find({
          where: { id: In(ids), status: BookStatus.Active },
          relations: { bookAuthors: { author: true } },
        })
      : [];
    const byId = new Map(rows.map((b) => [b.id, b]));
    return toPage(
      await this.cards(
        ids.flatMap((id) => (byId.has(id) ? [byId.get(id)!] : [])),
        userId,
      ),
      total,
      q,
    );
  }

  private async book(slug: string) {
    const book = await this.books.findOne({
      where: { slug, status: BookStatus.Active },
      relations: {
        bookAuthors: { author: true },
        bookCategories: { category: true },
        images: true,
        publisher: true,
      },
    });
    if (!book) throw new NotFoundException('Không tìm thấy sách');
    return book;
  }

  async detail(slug: string, userId?: string) {
    const b = await this.book(slug);
    const related = await this.relatedBooks(b, 5, userId);
    const updated = await this.books
      .createQueryBuilder()
      .update(Book)
      .set({ viewCount: () => 'view_count + 1' })
      .where('id = :id AND status = :status AND deleted_at IS NULL', {
        id: b.id,
        status: BookStatus.Active,
      })
      .returning('view_count')
      .execute();
    if (!updated.affected) throw new NotFoundException('Không tìm thấy sách');
    return {
      ...(await this.cards([b], userId))[0],
      description: b.description,
      images: b.images
        .sort((a, c) => a.sortOrder - c.sortOrder || a.id.localeCompare(c.id))
        .map((i) => ({ id: i.id, url: i.url, sortOrder: i.sortOrder })),
      categories: b.bookCategories.map((c) => brief(c.category)),
      publisher: b.publisher ? brief(b.publisher) : null,
      pageCount: b.pageCount,
      publishYear: b.publishYear,
      language: b.language,
      status: b.status,
      viewCount: Number(updated.raw[0].view_count),
      soldCount: b.soldCount,
      related,
    };
  }

  private async relatedBooks(b: Book, limit: number, userId?: string) {
    const categoryIds = b.bookCategories.map((c) => c.categoryId);
    const authorIds = b.bookAuthors.map((a) => a.authorId);
    if (!categoryIds.length && !authorIds.length) return [];
    const categoryMatch = categoryIds.length
      ? 'EXISTS (SELECT 1 FROM book_categories bc WHERE bc.book_id = b.id AND bc.category_id IN (:...categoryIds))'
      : 'FALSE';
    const authorMatch = authorIds.length
      ? 'EXISTS (SELECT 1 FROM book_authors ba WHERE ba.book_id = b.id AND ba.author_id IN (:...authorIds))'
      : 'FALSE';
    const qb = this.filtered(new BookQueryDto())
      .andWhere('b.id != :id', { id: b.id })
      .andWhere(`(${categoryMatch} OR ${authorMatch})`, {
        categoryIds,
        authorIds,
      })
      .orderBy(`CASE WHEN ${categoryMatch} THEN 0 ELSE 1 END`, 'ASC')
      .addOrderBy('b.soldCount', 'DESC')
      .addOrderBy('b.id', 'ASC')
      .limit(limit);
    const ids = (await qb.getMany()).map((row) => row.id);
    const rows = ids.length
      ? await this.books.find({
          where: { id: In(ids), status: BookStatus.Active },
          relations: { bookAuthors: { author: true } },
        })
      : [];
    return this.cards(
      ids.flatMap((id) => rows.filter((row) => row.id === id)),
      userId,
    );
  }

  async related(slug: string, limit: number, userId?: string) {
    return this.relatedBooks(await this.book(slug), limit, userId);
  }

  async categoryTree() {
    const rows = await this.categories.find({
      order: { sortOrder: 'ASC', name: 'ASC', id: 'ASC' },
    });
    const nodes: CategoryDto[] = rows.map((c) => ({
      ...brief(c),
      parentId: c.parentId,
      sortOrder: c.sortOrder,
      children: [],
    }));
    const byId = new Map(nodes.map((c) => [c.id, c]));
    for (const c of nodes)
      if (c.parentId) byId.get(c.parentId)?.children?.push(c);
    return nodes.filter((c) => !c.parentId);
  }

  async category(slug: string) {
    const c = await this.categories.findOneBy({ slug });
    if (!c) throw new NotFoundException('Không tìm thấy danh mục');
    const children = await this.categories.find({
      where: { parentId: c.id },
      order: { sortOrder: 'ASC', id: 'ASC' },
    });
    return {
      ...brief(c),
      parentId: c.parentId,
      sortOrder: c.sortOrder,
      children: children.map((v) => ({
        ...brief(v),
        parentId: v.parentId,
        sortOrder: v.sortOrder,
      })),
    };
  }

  async author(id: string) {
    const a = await this.authors.findOneBy({ id });
    if (!a) throw new NotFoundException('Không tìm thấy tác giả');
    return { ...brief(a), bio: a.bio, avatarUrl: a.avatarUrl };
  }

  async directory(kind: 'authors' | 'publishers', q: DirectoryQueryDto) {
    const repo: Repository<Author | Publisher> =
      kind === 'authors' ? this.authors : this.publishers;
    const order = parseSort(
      q.sort,
      { name: 'd.name', created: 'd.createdAt' },
      { column: 'd.name', dir: 'ASC' },
    );
    const qb = repo.createQueryBuilder('d');
    if (q.q)
      qb.where('public.f_unaccent(d.name) ILIKE public.f_unaccent(:kw)', {
        kw: pattern(q.q),
      });
    const [rows, total] = await qb
      .orderBy(order.column, order.dir)
      .addOrderBy('d.id', 'ASC')
      .skip(q.skip)
      .take(q.limit)
      .getManyAndCount();
    return toPage(
      rows.map((d) =>
        kind === 'authors'
          ? {
              ...brief(d),
              bio: (d as Author).bio,
              avatarUrl: (d as Author).avatarUrl,
            }
          : brief(d),
      ),
      total,
      q,
    );
  }

  async bookReviews(slug: string, q: ReviewQueryDto) {
    const b = await this.book(slug);
    const qb = this.reviews
      .createQueryBuilder('r')
      .innerJoinAndSelect('r.user', 'u')
      .select(['r', 'u.id', 'u.fullName', 'u.avatarUrl'])
      .where('r.book_id = :id AND r.status = :status', {
        id: b.id,
        status: ContentStatus.Approved,
      });
    if (q.rating !== undefined)
      qb.andWhere('r.rating = :rating', { rating: q.rating });
    if (q.hasImage !== undefined)
      qb.andWhere(
        `COALESCE(cardinality(r.image_urls), 0) ${q.hasImage ? '>' : '='} 0`,
      );
    if (q.verifiedOnly !== undefined)
      qb.andWhere('r.is_verified_purchase = :verified', {
        verified: q.verifiedOnly,
      });
    const [rows, total] = await qb
      .orderBy('r.createdAt', q.sort === 'created_asc' ? 'ASC' : 'DESC')
      .addOrderBy('r.id', 'ASC')
      .skip(q.skip)
      .take(q.limit)
      .getManyAndCount();
    return toPage(
      rows.map((r) => ({
        id: r.id,
        author: {
          id: r.user.id,
          fullName: r.user.fullName,
          avatarUrl: r.user.avatarUrl,
        },
        bookId: r.bookId,
        rating: r.rating,
        title: r.title,
        content: r.content,
        imageUrls: r.imageUrls ?? [],
        isVerifiedPurchase: r.isVerifiedPurchase,
        createdAt: r.createdAt,
      })),
      total,
      q,
    );
  }

  async suggestions(q: string, limit: number) {
    const books = await this.filtered(Object.assign(new BookQueryDto(), { q }))
      .select(['b.id', 'b.slug', 'b.title'])
      .orderBy('b.soldCount', 'DESC')
      .addOrderBy('b.id', 'ASC')
      .limit(limit)
      .getMany();
    const directory = async (repo: Repository<Author | Publisher>) => {
      const rows = await repo
        .createQueryBuilder('d')
        .where('public.f_unaccent(d.name) ILIKE public.f_unaccent(:kw)', {
          kw: pattern(q),
        })
        .orderBy('d.name', 'ASC')
        .addOrderBy('d.id', 'ASC')
        .limit(limit)
        .getMany();
      return rows.map(brief);
    };
    const [authors, publishers] = await Promise.all([
      directory(this.authors),
      directory(this.publishers),
    ]);
    return {
      books: books.map((b) => ({ id: b.id, slug: b.slug, title: b.title })),
      authors,
      publishers,
    };
  }

  async home(userId?: string) {
    const [categories, best, latest] = await Promise.all([
      this.categoryTree(),
      this.list(
        Object.assign(new BookQueryDto(), { sort: 'sold_desc', limit: 8 }),
        userId,
      ),
      this.list(Object.assign(new BookQueryDto(), { limit: 8 }), userId),
    ]);
    return { categories, bestSellers: best.items, newArrivals: latest.items };
  }

  async facets(q: BookQueryDto) {
    // Kiểm tra khoảng giá trước khi bỏ filter của nhóm price.
    this.filtered(q);
    const group = async (kind: 'categories' | 'authors' | 'publishers') => {
      const key =
        kind === 'categories'
          ? 'categoryId'
          : kind === 'authors'
            ? 'authorId'
            : 'publisherId';
      const qb = this.filtered(
        Object.assign(new BookQueryDto(), q, { [key]: undefined }),
      );
      if (kind === 'categories')
        qb.innerJoin('book_categories', 'link', 'link.book_id = b.id')
          .innerJoin('categories', 'leaf', 'leaf.id = link.category_id')
          .innerJoin(
            'categories',
            'd',
            '(d.id = leaf.id OR d.id = leaf.parent_id)',
          );
      else if (kind === 'authors')
        qb.innerJoin('book_authors', 'link', 'link.book_id = b.id').innerJoin(
          'authors',
          'd',
          'd.id = link.author_id',
        );
      else qb.innerJoin('publishers', 'd', 'd.id = b.publisher_id');
      const rows = await qb
        .select('d.id', 'id')
        .addSelect('d.name', 'name')
        .addSelect('d.slug', 'slug')
        .addSelect('COUNT(DISTINCT b.id)', 'count')
        .groupBy('d.id')
        .addGroupBy('d.name')
        .addGroupBy('d.slug')
        .orderBy('d.name', 'ASC')
        .addOrderBy('d.id', 'ASC')
        .getRawMany();
      return rows.map((r) => ({ ...r, count: Number(r.count) }));
    };
    const [categories, authors, publishers, availability, range] =
      await Promise.all([
        group('categories'),
        group('authors'),
        group('publishers'),
        this.filtered(
          Object.assign(new BookQueryDto(), q, { inStock: undefined }),
        )
          .select('CASE WHEN b.stock > 0 THEN TRUE ELSE FALSE END', 'available')
          .addSelect('COUNT(*)', 'count')
          .groupBy('CASE WHEN b.stock > 0 THEN TRUE ELSE FALSE END')
          .getRawMany(),
        this.filtered(
          Object.assign(new BookQueryDto(), q, {
            minPrice: undefined,
            maxPrice: undefined,
          }),
        )
          .select(`MIN(${PRICE})`, 'min')
          .addSelect(`MAX(${PRICE})`, 'max')
          .getRawOne(),
      ]);
    return {
      categories,
      authors,
      publishers,
      availability: [true, false].map((v) => ({
        value: v ? 'in_stock' : 'out_of_stock',
        count: Number(availability.find((r) => r.available === v)?.count ?? 0),
      })),
      priceRange: {
        min: range.min === null ? null : Number(range.min),
        max: range.max === null ? null : Number(range.max),
      },
    };
  }
}
