import 'reflect-metadata';
import { DataSource } from 'typeorm';
import { ALL_ENTITIES } from '../../entities';

/**
 * Integration test trên một Postgres CỤC BỘ dùng một lần (docker), đã áp dụng supabase/migrations.
 * Bật bằng `ADMIN_TEST_DATABASE_URL=postgres://postgres:test@localhost:54329/bookstore_test`.
 * Test ghi và TRUNCATE dữ liệu thật, nên helper này từ chối mọi host không phải localhost
 * (không bao giờ chạy trên DB Supabase dùng chung).
 */
export const TEST_DB_URL = process.env.ADMIN_TEST_DATABASE_URL;
export const hasTestDb = Boolean(TEST_DB_URL);

export async function openTestDb(): Promise<DataSource> {
  const host = new URL(TEST_DB_URL ?? '').hostname;
  if (!['localhost', '127.0.0.1', '::1', '[::1]'].includes(host)) {
    throw new Error(`Từ chối chạy integration test trên host "${host}": chỉ cho phép DB localhost.`);
  }
  const ds = new DataSource({
    type: 'postgres',
    url: TEST_DB_URL,
    entities: ALL_ENTITIES,
    synchronize: false,
    ssl: false,
  });
  await ds.initialize();
  return ds;
}

/** Xóa sạch mọi bảng public (trừ `system_settings` đã seed sẵn). */
export async function resetDb(ds: DataSource) {
  const rows = (await ds.query(
    `select tablename from pg_tables where schemaname = 'public' and tablename <> 'system_settings'`,
  )) as { tablename: string }[];
  const tables = rows.map((r) => `"${r.tablename}"`).join(', ');
  await ds.query(`truncate table ${tables} restart identity cascade`);
}

let counter = 0;
const slug = (name: string) => `${name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${(counter += 1)}`;

/** Seed tối thiểu bằng SQL thuần để test không phụ thuộc vào service đang được kiểm thử. */
export const seed = {
  async category(ds: DataSource, name: string, parentId: string | null = null): Promise<string> {
    const [row] = (await ds.query(
      'insert into categories(name, slug, parent_id) values ($1, $2, $3) returning id',
      [name, slug(name), parentId],
    )) as { id: string }[];
    return row.id;
  },
  async author(ds: DataSource, name: string): Promise<string> {
    const [row] = (await ds.query('insert into authors(name, slug) values ($1, $2) returning id', [
      name,
      slug(name),
    ])) as { id: string }[];
    return row.id;
  },
  async publisher(ds: DataSource, name: string): Promise<string> {
    const [row] = (await ds.query('insert into publishers(name, slug) values ($1, $2) returning id', [
      name,
      slug(name),
    ])) as { id: string }[];
    return row.id;
  },
  async book(
    ds: DataSource,
    b: {
      title: string;
      price?: number;
      stock?: number;
      status?: 'active' | 'hidden' | 'discontinued';
      deleted?: boolean;
      publisherId?: string | null;
      categories?: string[];
      authors?: string[];
    },
  ): Promise<string> {
    const [row] = (await ds.query(
      `insert into books(title, slug, price, stock, status, publisher_id, deleted_at)
       values ($1, $2, $3, $4, $5, $6, $7) returning id`,
      [
        b.title,
        slug(b.title),
        b.price ?? 100000,
        b.stock ?? 10,
        b.status ?? 'active',
        b.publisherId ?? null,
        b.deleted ? new Date() : null,
      ],
    )) as { id: string }[];
    for (const categoryId of b.categories ?? []) {
      await ds.query('insert into book_categories(book_id, category_id) values ($1, $2)', [row.id, categoryId]);
    }
    for (const authorId of b.authors ?? []) {
      await ds.query('insert into book_authors(book_id, author_id, sort_order) values ($1, $2, 0)', [
        row.id,
        authorId,
      ]);
    }
    return row.id;
  },
  async user(ds: DataSource, fullName: string, email: string): Promise<string> {
    const [row] = (await ds.query(
      `insert into users(email, password_hash, full_name, role, status)
       values ($1, 'x', $2, 'user', 'active') returning id`,
      [email, fullName],
    )) as { id: string }[];
    return row.id;
  },
  /**
   * Đơn một dòng sách kèm payment. DB bắt đơn bắt đầu ở trạng thái đầu luồng, nên `path` liệt kê
   * lần lượt các trạng thái cần đi qua (vd. `['confirmed', 'shipping']`).
   */
  async order(
    ds: DataSource,
    o: {
      bookId: string;
      userId?: string | null;
      guestEmail?: string;
      method?: 'cod' | 'banking';
      recipient?: string;
      phone?: string;
      quantity?: number;
      price?: number;
      createdAt?: string;
      path?: string[];
    },
  ): Promise<{ id: string; code: string }> {
    const method = o.method ?? (o.userId ? 'cod' : 'banking');
    const quantity = o.quantity ?? 1;
    const price = o.price ?? 100000;
    const subtotal = price * quantity;
    const [row] = (await ds.query(
      `insert into orders(user_id, guest_email, payment_method, idempotency_key, recipient_name, recipient_phone,
                          ship_address_line, subtotal, shipping_fee, total_amount, created_at)
       values ($1, $2, $3, $4, $5, $6, '1 Test Street', $7::bigint, 30000, $7::bigint + 30000, coalesce($8::timestamptz, now()))
       returning id, code`,
      [
        o.userId ?? null,
        o.userId ? null : (o.guestEmail ?? 'guest@test.local'),
        method,
        `key-${(counter += 1)}`,
        o.recipient ?? 'Recipient',
        o.phone ?? '0900000000',
        subtotal,
        o.createdAt ?? null,
      ],
    )) as { id: string; code: string }[];
    await ds.query(
      `insert into order_items(order_id, book_id, title_snapshot, unit_price, quantity, line_total)
       values ($1, $2, 'Snapshot', $3, $4, $5)`,
      [row.id, o.bookId, price, quantity, subtotal],
    );
    await ds.query(
      method === 'cod'
        ? `insert into payments(order_id, method, amount) values ($1, 'cod', $2)`
        : `insert into payments(order_id, method, amount, transfer_ref, qr_code_url, expires_at)
           select id, 'banking', $2, code, 'https://qr.test/x', now() + interval '10 minutes' from orders where id = $1`,
      [row.id, subtotal + 30000],
    );
    for (const status of o.path ?? []) {
      await ds.query('update orders set status = $1 where id = $2', [status, row.id]);
    }
    return row;
  },
};
