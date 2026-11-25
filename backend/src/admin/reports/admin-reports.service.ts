import { Injectable } from '@nestjs/common';
import { createHash } from 'node:crypto';
import { DataSource } from 'typeorm';
import Redis from 'ioredis';
import { InjectRedis } from '../../redis/redis.module';
import { RedisKeys } from '../../redis/redis.keys';
import { OrderStatus } from '../../entities';
import { parseDateRange } from '../admin.util';
import { BestSellersQueryDto, ReportRangeQueryDto } from './admin-reports.dto';

const CACHE_TTL_SECONDS = 180;
const GROUP_BY_SQL = { day: 'day', week: 'week', month: 'month' } as const;

/** A08 — Báo cáo doanh thu / đơn hàng / sản phẩm / coupon. Mọi GET (trừ export) cache Redis 180s. */
@Injectable()
export class AdminReportsService {
  constructor(
    private readonly db: DataSource,
    @InjectRedis() private readonly redis: Redis,
  ) {}

  private range(q: ReportRangeQueryDto) {
    return parseDateRange(q.from, q.to, 30);
  }

  private async cached<T>(name: string, params: Record<string, unknown>, fn: () => Promise<T>): Promise<T> {
    const hash = createHash('sha1').update(JSON.stringify(params)).digest('hex');
    const key = RedisKeys.report(name, hash);
    const cached = await this.redis.get(key);
    if (cached) return JSON.parse(cached) as T;
    const result = await fn();
    await this.redis.set(key, JSON.stringify(result), 'EX', CACHE_TTL_SECONDS);
    return result;
  }

  async summary(q: ReportRangeQueryDto) {
    const { from, to } = this.range(q);
    return this.cached('summary', { from, to }, async () => {
      const [row] = (await this.db.query(
        `select
           coalesce(sum(total_amount) filter (where status = 'completed' and completed_at >= $1 and completed_at < $2), 0)::bigint as total_revenue,
           count(*) filter (where status = 'completed' and completed_at >= $1 and completed_at < $2)::int as completed_orders,
           count(*) filter (where created_at >= $1 and created_at < $2)::int as total_orders,
           count(*) filter (where payment_method = 'banking' and created_at >= $1 and created_at < $2)::int as banking_total,
           count(*) filter (where payment_method = 'banking' and status = 'cancelled' and created_at >= $1 and created_at < $2)::int as banking_cancelled
         from orders`,
        [from, to],
      )) as {
        total_revenue: string;
        completed_orders: number;
        total_orders: number;
        banking_total: number;
        banking_cancelled: number;
      }[];
      const [{ n: newCustomers }] = (await this.db.query(
        `select count(*)::int as n from users where role = 'user' and created_at >= $1 and created_at < $2`,
        [from, to],
      )) as { n: number }[];
      const [{ amount: pendingRefundAmount }] = (await this.db.query(
        `select coalesce(sum(refund_amount), 0)::bigint as amount from return_requests where status = 'approved'`,
      )) as { amount: string }[];

      const totalRevenue = Number(row.total_revenue);
      const completedOrders = row.completed_orders;
      return {
        totalRevenue,
        completedOrders,
        totalOrders: row.total_orders,
        averageOrderValue: completedOrders > 0 ? Math.round(totalRevenue / completedOrders) : 0,
        newCustomers,
        bankingExpiredRate:
          row.banking_total > 0
            ? Math.round((row.banking_cancelled / row.banking_total) * 1000) / 10
            : null,
        pendingRefundAmount: Number(pendingRefundAmount),
      };
    });
  }

  async revenue(q: ReportRangeQueryDto) {
    const { from, to } = this.range(q);
    const groupBy = GROUP_BY_SQL[q.groupBy ?? 'day'];
    return this.cached('revenue', { from, to, groupBy }, async () => {
      const rows = (await this.db.query(
        `select to_char(date_trunc('${groupBy}', completed_at at time zone 'Asia/Ho_Chi_Minh'), 'YYYY-MM-DD') as period,
                sum(total_amount)::bigint as revenue, count(*)::int as order_count
         from orders
         where status = 'completed' and completed_at >= $1 and completed_at < $2
         group by 1 order by 1`,
        [from, to],
      )) as { period: string; revenue: string; order_count: number }[];
      return rows.map((r) => ({ period: r.period, revenue: Number(r.revenue), orderCount: r.order_count }));
    });
  }

  async ordersByStatus(q: ReportRangeQueryDto) {
    const { from, to } = this.range(q);
    return this.cached('orders-by-status', { from, to }, async () => {
      const rows = (await this.db.query(
        `select status, count(*)::int as n from orders where created_at >= $1 and created_at < $2 group by status`,
        [from, to],
      )) as { status: OrderStatus; n: number }[];
      const counts = Object.fromEntries(Object.values(OrderStatus).map((s) => [s, 0]));
      for (const r of rows) counts[r.status] = r.n;
      return { counts };
    });
  }

  async ordersOverTime(q: ReportRangeQueryDto) {
    const { from, to } = this.range(q);
    const groupBy = GROUP_BY_SQL[q.groupBy ?? 'day'];
    return this.cached('orders-over-time', { from, to, groupBy }, async () => {
      const rows = (await this.db.query(
        `select to_char(date_trunc('${groupBy}', created_at at time zone 'Asia/Ho_Chi_Minh'), 'YYYY-MM-DD') as period,
                count(*)::int as order_count
         from orders where created_at >= $1 and created_at < $2 group by 1 order by 1`,
        [from, to],
      )) as { period: string; order_count: number }[];
      return rows.map((r) => ({ period: r.period, orderCount: r.order_count }));
    });
  }

  async bestSellers(q: BestSellersQueryDto) {
    const { from, to } = this.range(q);
    const limit = q.limit ?? 10;
    return this.cached('best-sellers', { from, to, limit }, async () => {
      return (await this.db.query(
        `select oi.book_id as book_id,
                coalesce(b.title, max(oi.title_snapshot)) as title,
                b.slug as slug, b.cover_url as cover_url,
                sum(oi.quantity)::int as quantity_sold, sum(oi.line_total)::bigint as revenue
         from order_items oi
         join orders o on o.id = oi.order_id and o.status = 'completed'
           and o.completed_at >= $1 and o.completed_at < $2
         left join books b on b.id = oi.book_id
         group by oi.book_id, b.title, b.slug, b.cover_url
         order by quantity_sold desc
         limit $3`,
        [from, to, limit],
      )).map((r: Record<string, unknown>) => ({
        bookId: r.book_id,
        title: r.title,
        slug: r.slug ?? null,
        coverUrl: r.cover_url ?? null,
        quantitySold: Number(r.quantity_sold),
        revenue: Number(r.revenue),
      }));
    });
  }

  async coupons(q: ReportRangeQueryDto) {
    const { from, to } = this.range(q);
    return this.cached('coupons', { from, to }, async () => {
      return (await this.db.query(
        `select c.code as code, c.description as description, c.discount_type as discount_type,
                count(cu.id)::int as used_count, sum(cu.discount_amount)::bigint as total_discount
         from coupon_usages cu
         join coupons c on c.id = cu.coupon_id
         join orders o on o.id = cu.order_id
         where cu.released_at is null and o.created_at >= $1 and o.created_at < $2
         group by c.id, c.code, c.description, c.discount_type
         order by used_count desc`,
        [from, to],
      )).map((r: Record<string, unknown>) => ({
        code: r.code,
        description: r.description ?? null,
        discountType: r.discount_type,
        usedCount: Number(r.used_count),
        totalDiscount: Number(r.total_discount),
      }));
    });
  }
}
