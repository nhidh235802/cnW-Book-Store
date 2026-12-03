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
      // Cùng các trường mà danh sách Books / Orders / Customers tìm, để kết quả ở hai nơi khớp nhau.
      this.db.query(
        `select b.id, b.title, b.slug, b.cover_url, b.stock,
                array(select a.name from book_authors ba join authors a on a.id = ba.author_id
                      where ba.book_id = b.id order by ba.sort_order, a.name) as authors
         from books b
         where b.deleted_at is null and (
           public.f_unaccent(b.title) ILIKE public.f_unaccent($1)
           or b.slug ILIKE $1
           or exists (select 1 from book_authors ba join authors a on a.id = ba.author_id
                      where ba.book_id = b.id and public.f_unaccent(a.name) ILIKE public.f_unaccent($1)))
         order by b.title, b.id limit 5`,
        [kw],
      ),
      this.db.query(
        `select o.id, o.code, o.status, o.total_amount, o.recipient_name
         from orders o
         left join users u on u.id = o.user_id and u.deleted_at is null
         where o.code ILIKE $1
            or public.f_unaccent(o.recipient_name) ILIKE public.f_unaccent($1)
            or o.recipient_phone ILIKE $1
            or o.guest_email ILIKE $1
            or public.f_unaccent(u.full_name) ILIKE public.f_unaccent($1)
            or u.email ILIKE $1
         order by o.created_at desc, o.id limit 5`,
        [kw],
      ),
      // Chỉ khách hàng: tài khoản admin không có trang chi tiết khách hàng.
      this.db.query(
        `select id, full_name, email, status from users
         where deleted_at is null and role = 'user'
           and (email ILIKE $1 or phone ILIKE $1 or public.f_unaccent(full_name) ILIKE public.f_unaccent($1))
         order by created_at desc, id limit 5`,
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
        authors: b.authors,
      })),
      orders: orders.map((o: Record<string, unknown>) => ({
        id: o.id,
        code: o.code,
        status: o.status,
        totalAmount: Number(o.total_amount),
        recipientName: o.recipient_name,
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
