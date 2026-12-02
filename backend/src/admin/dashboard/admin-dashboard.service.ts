import { Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { SettingsService } from '../../settings/settings.service';
import { lowStockSql, NEW_CUSTOMERS_SQL, parseDateRange } from '../admin.util';
import { AdminReportsService } from '../reports/admin-reports.service';
import { DashboardRangeQueryDto, DashboardTopSellingQueryDto } from './admin-dashboard.dto';

const changePct = (curr: number, prev: number): number | null => {
  if (prev <= 0) return null;
  return Math.round(((curr - prev) / prev) * 1000) / 10;
};

/** Trang tổng quan admin — 4 KPI, biểu đồ, đơn mới, tồn thấp, bán chạy. */
@Injectable()
export class AdminDashboardService {
  constructor(
    private readonly db: DataSource,
    private readonly settings: SettingsService,
    private readonly reports: AdminReportsService,
  ) {}

  private async kpis(from: Date, to: Date) {
    const [row] = (await this.db.query(
      `select
         coalesce(sum(total_amount) filter (where status = 'completed' and completed_at >= $1 and completed_at < $2), 0)::bigint as revenue,
         count(*) filter (where created_at >= $1 and created_at < $2)::int as orders,
         (select coalesce(sum(oi.quantity), 0)::int from order_items oi join orders o on o.id = oi.order_id
            where o.status = 'completed' and o.completed_at >= $1 and o.completed_at < $2) as books_sold
       from orders`,
      [from, to],
    )) as { revenue: string; orders: number; books_sold: number }[];
    const [{ n: newCustomers }] = (await this.db.query(NEW_CUSTOMERS_SQL, [from, to])) as { n: number }[];
    return {
      revenue: Number(row.revenue),
      orders: row.orders,
      newCustomers,
      booksSold: row.books_sold,
    };
  }

  async summary(q: DashboardRangeQueryDto) {
    const { from, to } = parseDateRange(q.from, q.to, 30);
    const lengthMs = to.getTime() - from.getTime();
    const prevFrom = new Date(from.getTime() - lengthMs);
    const [curr, prev] = await Promise.all([this.kpis(from, to), this.kpis(prevFrom, from)]);
    return {
      revenue: { value: curr.revenue, changePct: changePct(curr.revenue, prev.revenue) },
      orders: { value: curr.orders, changePct: changePct(curr.orders, prev.orders) },
      newCustomers: { value: curr.newCustomers, changePct: changePct(curr.newCustomers, prev.newCustomers) },
      booksSold: { value: curr.booksSold, changePct: changePct(curr.booksSold, prev.booksSold) },
    };
  }

  salesChart(q: DashboardRangeQueryDto) {
    return this.reports.revenue(q);
  }

  async recentOrders(limit: number) {
    return (await this.db.query(
      `select id, code, status, recipient_name, total_amount, created_at
       from orders order by created_at desc limit $1`,
      [limit],
    )).map((r: Record<string, unknown>) => ({
      id: r.id,
      code: r.code,
      status: r.status,
      recipientName: r.recipient_name,
      totalAmount: Number(r.total_amount),
      createdAt: r.created_at,
    }));
  }

  async lowStock(limit: number) {
    const threshold = await this.settings.lowStockThreshold();
    return (await this.db.query(
      `select b.id, b.title, b.slug, b.cover_url, b.stock
       from books b
       where ${lowStockSql('b', '$1')}
       order by b.stock asc, b.id asc limit $2`,
      [threshold, limit],
    )).map((r: Record<string, unknown>) => ({
      bookId: r.id,
      title: r.title,
      slug: r.slug,
      coverUrl: r.cover_url,
      stock: r.stock,
      threshold,
    }));
  }

  /** Cùng khoảng ngày với `summary` (mặc định 30 ngày) để hai số liệu khớp nhau. */
  topSelling(q: DashboardTopSellingQueryDto) {
    return this.reports.bestSellers({ from: q.from, to: q.to, limit: q.limit ?? 5 });
  }
}
