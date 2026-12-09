import 'reflect-metadata';
import { describe, expect, it, vi } from 'vitest';
import { DataSource, type Repository } from 'typeorm';
import {
  ALL_ENTITIES,
  Author,
  Book,
  BookStatus,
  Category,
  Favorite,
  Publisher,
  Review,
} from '../entities';
import { createValidationPipe } from '../common/pipes/validation.pipe';
import { CatalogService } from './catalog.service';
import {
  BookQueryDto,
  ReviewQueryDto,
  SuggestionQueryDto,
} from './dto/catalog-query.dto';

const pipe = createValidationPipe();
const validate = (query: unknown, metatype = BookQueryDto) =>
  pipe.transform(query, { type: 'query', metatype });

describe('Catalog query validation', () => {
  it('uses common pagination and parses false without truthy string coercion', async () => {
    const q = await validate({
      inStock: 'false',
      minPrice: '0',
      sort: 'price_asc',
    });
    expect(q).toMatchObject({
      page: 1,
      limit: 20,
      inStock: false,
      minPrice: 0,
    });
  });
  it('parses comma-separated catalogue filters as UUID lists', async () => {
    const categoryIds = [
      '00000000-0000-4000-8000-000000000001',
      '00000000-0000-4000-8000-000000000002',
    ];
    const authorIds = [
      '00000000-0000-4000-8000-000000000003',
      '00000000-0000-4000-8000-000000000004',
    ];
    const publisherId = '00000000-0000-4000-8000-000000000005';
    const q = await validate({
      categoryId: categoryIds.join(','),
      authorId: authorIds.join(','),
      publisherId,
    });
    expect(q).toMatchObject({ categoryId: categoryIds, authorId: authorIds, publisherId: [publisherId] });
  });
  it('rejects invalid filters, legacy sorts and unknown fields', async () => {
    for (const query of [
      { inStock: 'yes' },
      { q: ' a ' },
      { authorId: 'bad' },
      { sort: 'newest' },
      { limit: '101' },
      { minPrice: '-1' },
      { format: 'paperback' },
    ]) {
      await expect(validate(query)).rejects.toMatchObject({ status: 422 });
    }
  });
  it('trims search and rejects missing suggestion keyword', async () => {
    expect((await validate({ q: '  sách  ' })).q).toBe('sách');
    await expect(
      pipe.transform({}, { type: 'query', metatype: SuggestionQueryDto }),
    ).rejects.toMatchObject({ status: 422 });
    const q = await pipe.transform(
      { hasImage: 'false', verifiedOnly: 'true' },
      { type: 'query', metatype: ReviewQueryDto },
    );
    expect(q).toMatchObject({ hasImage: false, verifiedOnly: true });
  });
});

// Build actual TypeORM metadata/SQL without connecting to a shared database.
async function service() {
  const db = new DataSource({ type: 'postgres', entities: ALL_ENTITIES });
  await (db as unknown as { buildMetadatas(): Promise<void> }).buildMetadatas();
  const catalog = new CatalogService(
    db.getRepository(Book),
    db.getRepository(Category),
    db.getRepository(Author),
    db.getRepository(Publisher),
    db.getRepository(Favorite),
    db.getRepository(Review),
  );
  return { db, catalog };
}

describe('Catalog PostgreSQL query construction', () => {
  it('returns 404 for a non-public book and only requests active records', async () => {
    const { db, catalog } = await service();
    const repo = db.getRepository(Book);
    vi.spyOn(repo, 'findOne').mockResolvedValue(null);
    await expect(catalog.detail('hidden')).rejects.toMatchObject({
      status: 404,
    });
    expect(repo.findOne).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { slug: 'hidden', status: BookStatus.Active },
      }),
    );
  });

  it('increments views atomically and returns the database value', async () => {
    const { db, catalog } = await service();
    const repo = db.getRepository(Book);
    vi.spyOn(repo, 'findOne').mockResolvedValue({
      id: '00000000-0000-4000-8000-000000000001',
      slug: 'book',
      status: BookStatus.Active,
      stock: 0,
      viewCount: 1,
      bookAuthors: [],
      bookCategories: [],
      images: [],
      publisher: null,
    } as unknown as Book);
    const qb = repo.createQueryBuilder().update(Book);
    vi.spyOn(repo, 'createQueryBuilder').mockReturnValue(qb as never);
    vi.spyOn(qb, 'execute').mockResolvedValue({
      affected: 1,
      generatedMaps: [],
      raw: [{ view_count: 42 }],
    });
    const result = await catalog.detail('book');
    expect(result.viewCount).toBe(42);
    expect(qb.getSql()).toContain('"view_count" + 1');
    expect(qb.getSql()).toContain('"deleted_at" IS NULL');
    expect(result.related).toEqual([]);
  });

  it('excludes deleted/hidden books, searches relations using EXISTS and binds escaped keywords', async () => {
    const { catalog } = await service();
    const qb = (
      catalog as unknown as {
        filtered(
          q: BookQueryDto,
        ): ReturnType<Repository<Book>['createQueryBuilder']>;
      }
    ).filtered(
      Object.assign(new BookQueryDto(), {
        q: "50%_tâm'",
        categoryId: ['category', 'category-two'],
        authorId: ['author', 'author-two'],
        publisherId: ['publisher', 'publisher-two'],
        inStock: false,
      }),
    );
    const [sql, params] = qb.getQueryAndParameters();
    expect(sql).toContain('"b"."deleted_at" IS NULL');
    expect(sql).toContain('EXISTS');
    expect(sql).toContain('c.parent_id');
    expect(sql).toContain('public.f_unaccent');
    expect(sql).toContain('"b"."stock" = 0');
    expect(sql).toContain('c.id IN');
    expect(sql).toContain('ba.author_id IN');
    expect(sql).toContain('"b"."publisher_id" IN');
    expect(sql).not.toContain("50%_tâm'");
    expect(params).toContain("%50\\%\\_tâm'%");
    expect(params).toContain(BookStatus.Active);
  });
  it('rejects reversed price ranges before querying', async () => {
    const { catalog } = await service();
    await expect(
      catalog.list(
        Object.assign(new BookQueryDto(), { minPrice: 200, maxPrice: 100 }),
      ),
    ).rejects.toMatchObject({ status: 422 });
  });
  it('paginates books before loading relations and preserves ID order', async () => {
    const { db, catalog } = await service();
    const repo = db.getRepository(Book);
    const qb = repo.createQueryBuilder('b');
    vi.spyOn(repo, 'createQueryBuilder').mockReturnValue(qb);
    vi.spyOn(qb, 'getCount').mockResolvedValue(2);
    vi.spyOn(qb, 'getMany').mockResolvedValue([
      { id: 'b' },
      { id: 'a' },
    ] as Book[]);
    vi.spyOn(repo, 'find').mockResolvedValue([
      { id: 'a', stock: 0, bookAuthors: [] },
      { id: 'b', stock: 1, bookAuthors: [] },
    ] as unknown as Book[]);
    const page = await catalog.list(
      Object.assign(new BookQueryDto(), { sort: 'price_asc' }),
    );
    expect(page.items.map((b) => b.id)).toEqual(['b', 'a']);
    expect(page.items.map((b) => b.inStock)).toEqual([true, false]);
    expect(page.items[0]).not.toHaveProperty('isFavorited');
    expect(page.meta.total).toBe(2);
    expect(qb.getSql()).toContain('COALESCE');
    expect(qb.getSql()).toContain('LIMIT 20');
    expect(qb.getSql()).not.toContain('JOIN');
  });
  it('maps favorites only for the authenticated user and sorts authors', async () => {
    const { db, catalog } = await service();
    const favoriteRepo = db.getRepository(Favorite);
    vi.spyOn(favoriteRepo, 'findBy').mockResolvedValue([
      { bookId: 'a' },
    ] as Favorite[]);
    const rows = [
      {
        id: 'a',
        stock: 1,
        bookAuthors: [
          {
            authorId: 'z',
            sortOrder: 1,
            author: { id: 'z', name: 'Z', slug: 'z' },
          },
          {
            authorId: 'x',
            sortOrder: 0,
            author: { id: 'x', name: 'X', slug: 'x' },
          },
        ],
      },
    ] as Book[];
    const cards = await (
      catalog as unknown as {
        cards(
          rows: Book[],
          userId: string,
        ): Promise<{ isFavorited: boolean; authors: { id: string }[] }[]>;
      }
    ).cards(rows, 'user');
    expect(cards[0].isFavorited).toBe(true);
    expect(cards[0].authors.map((a) => a.id)).toEqual(['x', 'z']);
    expect(favoriteRepo.findBy).toHaveBeenCalledWith(
      expect.objectContaining({ userId: 'user' }),
    );
  });
});
