import 'reflect-metadata';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { DataSource, type QueryRunner } from 'typeorm';
import {
  ALL_ENTITIES,
  Author,
  Book,
  Category,
  Favorite,
  Publisher,
  Review,
} from '../entities';
import { CatalogService } from './catalog.service';
import {
  BOOK_SORTS,
  BookQueryDto,
  DirectoryQueryDto,
  ReviewQueryDto,
} from './dto/catalog-query.dto';

/** Opt-in: DB của nhóm chỉ được đọc; không migration/seed/tăng lượt xem. */
describe.skipIf(process.env.CATALOG_DB_TEST !== '1')(
  'Catalog PostgreSQL read-only integration',
  () => {
    let db: DataSource;
    let runner: QueryRunner;
    let catalog: CatalogService;

    beforeAll(async () => {
      const { config } = await import('dotenv');
      config({ quiet: true });
      db = new DataSource({
        type: 'postgres',
        url: process.env.DATABASE_URL,
        entities: ALL_ENTITIES,
        synchronize: false,
        ssl:
          process.env.DATABASE_SSL === 'false'
            ? false
            : { rejectUnauthorized: false },
        extra: { connectionTimeoutMillis: 10000 },
      });
      await db.initialize();
      runner = db.createQueryRunner();
      await runner.startTransaction();
      await runner.query('SET TRANSACTION READ ONLY');
      await runner.query("SET LOCAL statement_timeout = '10s'");
      const repo = runner.manager;
      catalog = new CatalogService(
        repo.getRepository(Book),
        repo.getRepository(Category),
        repo.getRepository(Author),
        repo.getRepository(Publisher),
        repo.getRepository(Favorite),
        repo.getRepository(Review),
      );
    }, 20000);

    afterAll(async () => {
      if (runner?.isTransactionActive) await runner.rollbackTransaction();
      if (runner && !runner.isReleased) await runner.release();
      if (db?.isInitialized) await db.destroy();
    });

    it('executes all book sorts, price/stock filters and accent-insensitive search', async () => {
      for (const sort of BOOK_SORTS) {
        const page = await catalog.list(
          Object.assign(new BookQueryDto(), { sort, limit: 2 }),
        );
        expect(page.items.length).toBeLessThanOrEqual(2);
      }
      await catalog.list(
        Object.assign(new BookQueryDto(), {
          q: 'sách',
          minPrice: 0,
          maxPrice: 1000000,
          inStock: false,
          minRating: 1,
          categoryId: ['00000000-0000-4000-8000-000000000001'],
          authorId: ['00000000-0000-4000-8000-000000000002'],
          publisherId: ['00000000-0000-4000-8000-000000000003'],
        }),
      );
    });

    it('executes facets, directory search, suggestions and home', async () => {
      const facets = await catalog.facets(
        Object.assign(new BookQueryDto(), {
          q: 'sách',
          inStock: true,
          minPrice: 0,
        }),
      );
      expect(facets.availability).toHaveLength(2);
      await catalog.directory(
        'authors',
        Object.assign(new DirectoryQueryDto(), { q: 'nguyễn' }),
      );
      await catalog.directory('publishers', new DirectoryQueryDto());
      await catalog.suggestions('sách', 3);
      await catalog.home();
    });

    it('executes relation/review reads for a public book when one exists', async (context) => {
      const page = await catalog.list(
        Object.assign(new BookQueryDto(), { limit: 1 }),
      );
      if (!page.items.length) {
        context.skip(
          'Database chưa có sách công khai để kiểm tra related/reviews',
        );
        return;
      }
      const slug = page.items[0].slug;
      await catalog.related(slug, 5);
      await catalog.bookReviews(
        slug,
        Object.assign(new ReviewQueryDto(), {
          hasImage: true,
          verifiedOnly: true,
        }),
      );
    });
  },
);
