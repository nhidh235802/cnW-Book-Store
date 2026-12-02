import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { DataSource } from 'typeorm';
import { hasTestDb, openTestDb, resetDb, seed } from '../testing/test-db';
import { AdminSearchQueryDto } from './admin-search.dto';
import { AdminSearchService } from './admin-search.service';

/** Chạy trên Postgres cục bộ (xem testing/test-db.ts); bỏ qua nếu không đặt ADMIN_TEST_DATABASE_URL. */
describe.skipIf(!hasTestDb)('Admin quick search on local Postgres', () => {
  let ds: DataSource;
  let service: AdminSearchService;

  beforeAll(async () => {
    ds = await openTestDb();
    service = new AdminSearchService(ds);
  }, 30000);

  afterAll(async () => {
    await ds?.destroy();
  });

  beforeEach(async () => {
    await resetDb(ds);
  });

  it('trims before checking the two-character minimum', async () => {
    const check = async (q: string) => {
      const dto = plainToInstance(AdminSearchQueryDto, { q });
      return { q: dto.q, invalid: (await validate(dto)).map((e) => e.property) };
    };
    expect(await check('  a  ')).toEqual({ q: 'a', invalid: ['q'] });
    expect(await check('    ')).toEqual({ q: '', invalid: ['q'] });
    expect(await check('  ab ')).toEqual({ q: 'ab', invalid: [] });
  });

  it('finds books by title, slug or author and skips deleted ones', async () => {
    const author = await seed.author(ds, 'Nguyễn Nhật Ánh');
    await seed.book(ds, { title: 'Mắt biếc', authors: [author] });
    await seed.book(ds, { title: 'Đã xóa', authors: [author], deleted: true });
    await seed.book(ds, { title: 'Khác' });

    const titles = async (q: string) => (await service.search(q)).books.map((b: { title: unknown }) => b.title);
    expect(await titles('nhat anh')).toEqual(['Mắt biếc']);
    expect(await titles('mat biec')).toEqual(['Mắt biếc']);
    expect(await titles('m-t-bi-c')).toEqual(['Mắt biếc']); // slug của dữ liệu seed
    expect((await service.search('nhat anh')).books[0]).toMatchObject({ authors: ['Nguyễn Nhật Ánh'] });
    expect(await titles('%%')).toEqual([]);
  });

  it('finds orders by code, recipient, phone, guest email and account holder', async () => {
    const book = await seed.book(ds, { title: 'Sách' });
    const userId = await seed.user(ds, 'Trần Văn Chủ', 'chu@test.local');
    const guest = await seed.order(ds, {
      bookId: book,
      guestEmail: 'vang.lai@mail.test',
      recipient: 'Lê Thị Nhận',
      phone: '0912345678',
    });
    const member = await seed.order(ds, { bookId: book, userId, recipient: 'Người khác' });

    const codes = async (q: string) => (await service.search(q)).orders.map((o: { code: unknown }) => o.code);
    expect(await codes('vang.lai@')).toEqual([guest.code]);
    expect(await codes('thi nhan')).toEqual([guest.code]);
    expect(await codes('2345678')).toEqual([guest.code]);
    expect(await codes(guest.code)).toEqual([guest.code]);
    expect(await codes('van chu')).toEqual([member.code]);
    expect(await codes('chu@test')).toEqual([member.code]);
    expect((await service.search('thi nhan')).orders[0]).toMatchObject({ recipientName: 'Lê Thị Nhận' });
  });

  it('returns customers only, by name, email or phone, at most five', async () => {
    const ids = await Promise.all(
      Array.from({ length: 7 }, (_, i) => seed.user(ds, `Khách Hàng ${i}`, `khach${i}@test.local`)),
    );
    await ds.query(`update users set phone = '0987000111' where id = $1`, [ids[0]]);
    await ds.query(`update users set deleted_at = now() where id = $1`, [ids[1]]);
    await ds.query(`update users set role = 'admin' where id = $1`, [ids[2]]);

    const emails = async (q: string) => (await service.search(q)).users.map((u: { email: unknown }) => u.email);
    expect(await emails('khach hang')).toHaveLength(5);
    expect(await emails('987000')).toEqual(['khach0@test.local']);
    expect(await emails('khach1@')).toEqual([]);
    expect(await emails('khach2@')).toEqual([]);
  });
});
