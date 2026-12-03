import 'reflect-metadata';
import { ConflictException, NotFoundException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import type { DataSource } from 'typeorm';
import { AdminTaxonomyService } from './admin-taxonomy.service';

interface FakeOptions {
  /** Hàng trả về khi khóa `select id … for update` (rỗng = không tồn tại). */
  locked?: unknown[];
  /** Số sách đếm được. */
  bookCount?: number;
  /** Bản ghi findOne trả về. */
  row?: object | null;
  hasChildren?: boolean;
}

/** DataSource giả: transaction() chạy callback với một EntityManager giả và ghi lại các câu lệnh. */
function fake({ locked = [{ id: 'x' }], bookCount = 0, row = {}, hasChildren = false }: FakeOptions = {}) {
  const queries: string[] = [];
  const deleted: string[] = [];
  const repo = {
    findOne: vi.fn().mockResolvedValue(row),
    existsBy: vi.fn().mockResolvedValue(hasChildren),
    delete: vi.fn((id: string) => {
      deleted.push(id);
      return Promise.resolve();
    }),
  };
  const em = {
    query: vi.fn((sql: string) => {
      queries.push(sql);
      if (/for update/i.test(sql)) return Promise.resolve(locked);
      return Promise.resolve([{ n: bookCount }]);
    }),
    getRepository: () => repo,
  };
  const db = {
    transaction: (cb: (m: typeof em) => unknown) => Promise.resolve(cb(em)),
    query: em.query,
  } as unknown as DataSource;
  return { service: new AdminTaxonomyService(db), queries, deleted, repo };
}

const author = { id: 'a1', name: 'Nam Cao', slug: 'nam-cao', bio: null, avatarUrl: null };

describe('AdminTaxonomyService delete guards', () => {
  it('locks the row (FOR UPDATE) before counting books, then deletes and returns the before-snapshot', async () => {
    const { service, queries, deleted } = fake({ row: author, bookCount: 0 });
    const before = await service.deleteAuthor('a1');
    expect(before).toEqual({ name: 'Nam Cao', slug: 'nam-cao', bio: null, avatarUrl: null });
    expect(deleted).toEqual(['a1']);
    expect(queries[0]).toMatch(/from authors where id = \$1 for update/);
    expect(queries[1]).toMatch(/book_authors/);
  });

  it('counts only books that are not soft-deleted', async () => {
    const { service, queries } = fake({ row: author });
    await service.deleteAuthor('a1');
    expect(queries[1]).toContain('b.deleted_at is null');
  });

  it('refuses to delete an author that still has books (409) and does not delete', async () => {
    const { service, deleted } = fake({ row: author, bookCount: 2 });
    await expect(service.deleteAuthor('a1')).rejects.toBeInstanceOf(ConflictException);
    expect(deleted).toEqual([]);
  });

  it('returns 404 when the row does not exist', async () => {
    const { service } = fake({ locked: [], row: null });
    await expect(service.deleteAuthor('missing')).rejects.toBeInstanceOf(NotFoundException);
  });

  it('refuses to delete a category that has subcategories or books', async () => {
    const category = { id: 'c1', name: 'Văn học', slug: 'van-hoc', parentId: null, sortOrder: 0 };
    const withChildren = fake({ row: category, hasChildren: true });
    await expect(withChildren.service.deleteCategory('c1')).rejects.toThrow('danh mục con');
    const withBooks = fake({ row: category, bookCount: 3 });
    await expect(withBooks.service.deleteCategory('c1')).rejects.toThrow('còn sách');
    expect(withBooks.deleted).toEqual([]);
  });

  it('deletes an empty category and snapshots it', async () => {
    const category = { id: 'c1', name: 'Văn học', slug: 'van-hoc', parentId: null, sortOrder: 4 };
    const { service, deleted } = fake({ row: category });
    expect(await service.deleteCategory('c1')).toEqual({
      name: 'Văn học',
      slug: 'van-hoc',
      parentId: null,
      sortOrder: 4,
    });
    expect(deleted).toEqual(['c1']);
  });

  it('refuses to delete a publisher that still has books', async () => {
    const { service } = fake({ row: { id: 'p1', name: 'NXB Trẻ', slug: 'nxb-tre' }, bookCount: 1 });
    await expect(service.deletePublisher('p1')).rejects.toBeInstanceOf(ConflictException);
  });
});

describe('AdminTaxonomyService bulk delete', () => {
  it('collects per-id failures and snapshots of what was deleted', async () => {
    const service = new AdminTaxonomyService({} as DataSource);
    vi.spyOn(service, 'deleteAuthor').mockImplementation((id: string) =>
      id === 'bad' ? Promise.reject(new ConflictException('Tác giả còn sách, không xóa được')) : Promise.resolve({ name: id }),
    );
    const result = await service.bulkDeleteAuthors(['a', 'bad', 'b']);
    expect(result.succeeded).toBe(2);
    expect(result.failed).toEqual([{ id: 'bad', reason: 'Tác giả còn sách, không xóa được' }]);
    expect(result.deleted).toEqual([
      { id: 'a', before: { name: 'a' } },
      { id: 'b', before: { name: 'b' } },
    ]);
  });
});
