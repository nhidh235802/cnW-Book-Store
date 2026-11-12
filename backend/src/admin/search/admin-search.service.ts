import { Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { escapeLike } from '../admin.util';

/** Tìm nhanh toàn cục cho thanh search trên header admin. */
@Injectable()
export class AdminSearchService {
  constructor(private readonly db: DataSource) {}

  async search(q: string) {
    const kw = `%${escapeLike(q)}%`;
    const [books, orders, users] = await Promise.all([
      this.db.query(
        `select id, title, slug, cover_url, stock from books
         where deleted_at is null and public.f_unaccent(title) ILIKE public.f_unaccent($1)
         order by title limit 5`,
        [kw],
      ),
      this.db.query(
        `select id, code, status, total_amount from orders where code ILIKE $1 order by created_at desc limit 5`,
        [kw],
      ),
      this.db.query(
        `select id, full_name, email, status from users
         where deleted_at is null and (email ILIKE $1 or public.f_unaccent(full_name) ILIKE public.f_unaccent($1))
         order by created_at desc limit 5`,
        [kw],
      ),
    ]);
    return {
      books: books.map((b: Record<string, unknown>) => ({
        id: b.id,
        title: b.title,
        slug: b.slug,
        coverUrl: b.cover_url,
        stock: b.stock,
      })),
      orders: orders.map((o: Record<string, unknown>) => ({
        id: o.id,
        code: o.code,
        status: o.status,
        totalAmount: Number(o.total_amount),
      })),
      users: users.map((u: Record<string, unknown>) => ({
        id: u.id,
        fullName: u.full_name,
        email: u.email,
        status: u.status,
      })),
    };
  }
}
