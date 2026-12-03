import { Injectable, Logger } from '@nestjs/common';
import { DataSource, EntityManager } from 'typeorm';
import { ORDER_STATUS_LABELS } from '../admin/admin.util';
import { OrderStatus, StockMovementType } from '../entities';
import { MailService } from '../mail/mail.service';
import {
  ORDER_JOBS_ENABLED_AT_KEY,
  SettingsService,
} from '../settings/settings.service';

type LockedOrder = { id: string; code: string; email: string | null };

/** Kết quả một đơn đã được job chuyển trạng thái. */
type Moved = LockedOrder & {
  /** Thời điểm đơn đủ điều kiện, để biết có phải tồn đọng từ trước khi bật job. */
  dueAt: Date;
};

export interface SweepResult {
  expired: number;
  refused: number;
  completed: number;
}

const DAY = `interval '24 hours'`;
const OPEN_RETURN = `select 1 from return_requests r where r.order_id = o.id and r.status in ('requested','approved')`;

/**
 * Job tự động trên đơn hàng (S07, S08, S09 trong dbV2.md). Mỗi đơn một transaction: khóa đơn
 * đang đúng trạng thái cũ, kiểm tra lại điều kiện rồi mới đổi; bên nào đổi trước thì bên kia bỏ qua.
 */
@Injectable()
export class OrderJobsService {
  private readonly log = new Logger(OrderJobsService.name);

  constructor(
    private readonly db: DataSource,
    private readonly settings: SettingsService,
    private readonly mail: MailService,
  ) {}

  /** Mốc bật job lần đầu (ghi một lần, không ghi đè). Đơn đã quá hạn trước mốc này không gửi email. */
  async enabledAt(): Promise<Date> {
    await this.db.query(
      'insert into system_settings(key, value) values ($1, to_jsonb(now())) on conflict (key) do nothing',
      [ORDER_JOBS_ENABLED_AT_KEY],
    );
    const [row] = await this.db.query(
      `select (value #>> '{}')::timestamptz as at from system_settings where key = $1`,
      [ORDER_JOBS_ENABLED_AT_KEY],
    );
    return row.at;
  }

  async sweep(): Promise<SweepResult> {
    const since = await this.enabledAt();
    return {
      expired: await this.cancelExpired(since),
      refused: await this.returnRefused(since),
      completed: await this.completeDelivered(since),
    };
  }

  /** S07: đơn banking chưa trả đã hết hạn QR → `cancelled`, nhả kho và lượt coupon. */
  private async cancelExpired(since: Date) {
    const ids = await this.ids(
      `select o.id from orders o join payments p on p.order_id = o.id
       where o.status = 'pending_payment' and p.status in ('pending','failed') and p.expires_at <= now()
       order by p.expires_at`,
    );
    return this.each(ids, since, OrderStatus.Cancelled, async (em, id) => {
      const order = await this.lock(em, id, OrderStatus.PendingPayment);
      if (!order) return null;
      const [due] = await em.query(
        `select expires_at as "dueAt" from payments
         where order_id = $1 and status in ('pending','failed') and expires_at <= now()`,
        [id],
      );
      if (!due) return null;
      await this.move(
        em,
        id,
        OrderStatus.PendingPayment,
        OrderStatus.Cancelled,
        'cancelled_at',
        'Hết hạn thanh toán',
      );
      await this.restock(em, id, StockMovementType.CancelRelease);
      await this.releaseCoupon(em, id);
      await em.query(
        `update payments set status = 'expired' where order_id = $1`,
        [id],
      );
      return { ...order, dueAt: due.dueAt };
    });
  }

  /** S08: khách không nhận hàng quá `refused_restock_days` → `returned`, cộng kho. */
  private async returnRefused(since: Date) {
    const days = await this.settings.refusedRestockDays();
    const ids = await this.ids(
      `select id from orders where status = 'delivery_refused' and refused_at <= now() - $1::int * ${DAY}
       order by refused_at`,
      [days],
    );
    return this.each(ids, since, OrderStatus.Returned, async (em, id) => {
      const order = await this.lock(em, id, OrderStatus.DeliveryRefused);
      if (!order) return null;
      const [due] = await em.query(
        `select refused_at + $2::int * ${DAY} as "dueAt" from orders
         where id = $1 and refused_at <= now() - $2::int * ${DAY}`,
        [id, days],
      );
      if (!due) return null;
      await this.move(
        em,
        id,
        OrderStatus.DeliveryRefused,
        OrderStatus.Returned,
        'returned_at',
        'Tự hoàn kho đơn khách không nhận',
      );
      await this.restock(em, id, StockMovementType.RefusedReturn);
      // COD chưa thu được tiền; banking đã trả thì giữ `success`, không hoàn.
      await em.query(
        `update payments set status = 'failed' where order_id = $1 and method = 'cod' and status = 'pending'`,
        [id],
      );
      return { ...order, dueAt: due.dueAt };
    });
  }

  /** S09: đã giao quá `return_window_days`, không có yêu cầu trả đang mở → `completed`. */
  private async completeDelivered(since: Date) {
    const days = await this.settings.returnWindowDays();
    const ids = await this.ids(
      `select o.id from orders o
       where o.status = 'delivered' and o.delivered_at <= now() - $1::int * ${DAY} and not exists (${OPEN_RETURN})
       order by o.delivered_at`,
      [days],
    );
    return this.each(ids, since, OrderStatus.Completed, async (em, id) => {
      const order = await this.lock(em, id, OrderStatus.Delivered);
      if (!order) return null;
      // Yêu cầu bị từ chối sau khi hết cửa sổ trả hàng thì đơn đến hạn từ lúc từ chối
      // (greatest bỏ qua null).
      const [due] = await em.query(
        `select greatest(o.delivered_at + $2::int * ${DAY},
                         (select r.reviewed_at from return_requests r where r.order_id = o.id)) as "dueAt"
         from orders o
         where o.id = $1 and o.delivered_at <= now() - $2::int * ${DAY} and not exists (${OPEN_RETURN})`,
        [id, days],
      );
      if (!due) return null;
      await this.move(
        em,
        id,
        OrderStatus.Delivered,
        OrderStatus.Completed,
        'completed_at',
        'Tự hoàn tất sau thời hạn trả hàng',
      );
      return { ...order, dueAt: due.dueAt };
    });
  }

  private async ids(sql: string, params: unknown[] = []): Promise<string[]> {
    const rows = (await this.db.query(sql, params)) as { id: string }[];
    return rows.map((r) => r.id);
  }

  /** Mỗi đơn một transaction; một đơn lỗi không chặn các đơn còn lại. Email chỉ gửi sau commit. */
  private async each(
    ids: string[],
    since: Date,
    to: OrderStatus,
    handle: (em: EntityManager, id: string) => Promise<Moved | null>,
  ) {
    let count = 0;
    for (const id of ids) {
      let moved: Moved | null;
      try {
        moved = await this.db.transaction((em) => handle(em, id));
      } catch (error) {
        this.log.error(
          `Không xử lý được đơn ${id} (→ ${to}): ${(error as Error).message}`,
        );
        continue;
      }
      if (!moved) continue;
      count += 1;
      if (moved.email && moved.dueAt >= since)
        await this.mail
          .send('order-status', moved.email, {
            orderCode: moved.code,
            statusLabel: ORDER_STATUS_LABELS[to],
          })
          .catch(() =>
            this.log.warn(
              `Đơn ${moved.code} đã đổi trạng thái, chưa đưa được email vào hàng đợi`,
            ),
          );
    }
    return count;
  }

  /** Khóa đơn nếu vẫn đang ở trạng thái `from`. */
  private async lock(
    em: EntityManager,
    id: string,
    from: OrderStatus,
  ): Promise<LockedOrder | undefined> {
    const [order] = await em.query(
      `select o.id, o.code, coalesce(u.email, o.guest_email)::text as email
       from orders o left join users u on u.id = o.user_id
       where o.id = $1 and o.status = $2 for update of o`,
      [id, from],
    );
    return order;
  }

  private async move(
    em: EntityManager,
    id: string,
    from: OrderStatus,
    to: OrderStatus,
    timestampColumn: 'cancelled_at' | 'returned_at' | 'completed_at',
    note: string,
  ) {
    await em.query(
      `update orders set status = $1, ${timestampColumn} = now() where id = $2 and status = $3`,
      [to, id, from],
    );
    await em.query(
      `insert into order_status_history(order_id, from_status, to_status, actor_type, note)
       values ($1, $2, $3, 'system', $4)`,
      [id, from, to, note],
    );
  }

  /** Cộng lại tồn, khóa sách theo id tăng dần (cùng thứ tự với lúc đặt hàng) để tránh deadlock. */
  private async restock(
    em: EntityManager,
    orderId: string,
    type: StockMovementType,
  ) {
    const items = (await em.query(
      `select book_id as "bookId", sum(quantity)::int as quantity from order_items
       where order_id = $1 group by book_id order by book_id`,
      [orderId],
    )) as { bookId: string; quantity: number }[];
    for (const item of items) {
      const [book] = await em.query(
        'with updated as (update books set stock = stock + $1 where id = $2 returning stock) select stock from updated',
        [item.quantity, item.bookId],
      );
      await em.query(
        `insert into stock_movements(book_id, type, quantity, stock_after, ref_type, ref_id)
         values ($1, $2, $3, $4, 'order', $5)`,
        [item.bookId, type, item.quantity, book.stock, orderId],
      );
    }
  }

  private async releaseCoupon(em: EntityManager, orderId: string) {
    await em.query(
      `with released as (
         update coupon_usages set released_at = now() where order_id = $1 and released_at is null returning coupon_id
       )
       update coupons c set used_count = c.used_count - 1 from released r where c.id = r.coupon_id`,
      [orderId],
    );
  }
}
