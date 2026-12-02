import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Brackets, DataSource, Repository } from 'typeorm';
import { toPage } from '../../common/dto/page.dto';
import { parseSort } from '../../common/dto/sort';
import { validationError } from '../../common/errors';
import {
  ActorType,
  Order,
  OrderStatus,
  OrderStatusHistory,
  PaymentMethod,
  PaymentStatus,
} from '../../entities';
import { MailService } from '../../mail/mail.service';
import { escapeLike, ORDER_STATUS_LABELS, parseOptionalRange } from '../admin.util';
import { AdminOrderQueryDto, UpdateOrderStatusDto } from './admin-orders.dto';

const ORDER_SORTS = { created: 'o.createdAt', total: 'o.totalAmount' };

/** Bước chuyển admin được phép (bảng 3.1 dbV2.md): trạng thái đích → trạng thái nguồn bắt buộc. */
const ADMIN_TRANSITIONS: Partial<Record<OrderStatus, OrderStatus>> = {
  [OrderStatus.Confirmed]: OrderStatus.PendingConfirmation,
  [OrderStatus.Shipping]: OrderStatus.Confirmed,
  [OrderStatus.Delivered]: OrderStatus.Shipping,
  [OrderStatus.DeliveryRefused]: OrderStatus.Shipping,
  [OrderStatus.Completed]: OrderStatus.Delivered,
};

/** Cột mốc thời gian ghi kèm mỗi bước chuyển. */
const TIMESTAMP_COLUMNS: Partial<Record<OrderStatus, string>> = {
  [OrderStatus.Confirmed]: 'confirmed_at',
  [OrderStatus.Shipping]: 'shipped_at',
  [OrderStatus.Delivered]: 'delivered_at',
  [OrderStatus.DeliveryRefused]: 'refused_at',
  [OrderStatus.Completed]: 'completed_at',
};

/** A03 + mục 2.5 dbV2 — admin theo dõi và chuyển trạng thái đơn. */
@Injectable()
export class AdminOrdersService {
  constructor(
    @InjectRepository(Order) private readonly orders: Repository<Order>,
    private readonly db: DataSource,
    private readonly mail: MailService,
  ) {}

  async list(q: AdminOrderQueryDto) {
    const qb = this.orders
      .createQueryBuilder('o')
      .leftJoinAndSelect('o.user', 'u')
      .leftJoinAndSelect('o.payment', 'p');
    if (q.status) qb.andWhere('o.status = :status', { status: q.status });
    if (q.paymentMethod) qb.andWhere('o.paymentMethod = :pm', { pm: q.paymentMethod });
    // Mỗi đầu mút độc lập: chỉ `from` = từ ngày đó trở đi, chỉ `to` = đến hết ngày đó (không tự giới hạn 365 ngày).
    const { from, to } = parseOptionalRange(q.from, q.to);
    if (from) qb.andWhere('o.createdAt >= :from', { from });
    if (to) qb.andWhere('o.createdAt < :to', { to });
    if (q.q?.trim()) {
      const kw = `%${escapeLike(q.q.trim())}%`;
      qb.andWhere(
        new Brackets((w) => {
          w.where('o.code ILIKE :kw', { kw })
            .orWhere('public.f_unaccent(o.recipient_name) ILIKE public.f_unaccent(:kw)', { kw })
            .orWhere('o.recipient_phone ILIKE :kw', { kw })
            .orWhere('public.f_unaccent(u.full_name) ILIKE public.f_unaccent(:kw)', { kw })
            .orWhere('u.email ILIKE :kw', { kw })
            .orWhere('o.guest_email ILIKE :kw', { kw });
        }),
      );
    }
    const order = parseSort(q.sort, ORDER_SORTS, { column: 'o.createdAt', dir: 'DESC' });
    qb.orderBy(order.column, order.dir).addOrderBy('o.id', 'ASC').skip(q.skip).take(q.limit);
    const [rows, total] = await qb.getManyAndCount();

    // itemCount = tổng số lượng cuốn, không phải số dòng.
    const sums = rows.length
      ? ((await this.db.query(
          'select order_id, sum(quantity)::int as qty from order_items where order_id = any($1) group by order_id',
          [rows.map((o) => o.id)],
        )) as { order_id: string; qty: number }[])
      : [];
    const qtyMap = new Map(sums.map((s) => [s.order_id, s.qty]));
    return toPage(rows.map((o) => this.toRow(o, qtyMap.get(o.id) ?? 0)), total, q);
  }

  async statusCounts() {
    const rows = (await this.db.query(
      'select status, count(*)::int as n from orders group by status',
    )) as { status: OrderStatus; n: number }[];
    const counts = Object.fromEntries(Object.values(OrderStatus).map((s) => [s, 0]));
    let total = 0;
    for (const r of rows) {
      counts[r.status] = r.n;
      total += r.n;
    }
    return { counts, total };
  }

  async detail(id: string) {
    const o = await this.orders.findOne({
      where: { id },
      relations: { user: true, payment: true, items: true, returnRequest: true },
    });
    if (!o) throw new NotFoundException('Không tìm thấy đơn hàng');
    const itemCount = o.items.reduce((s, i) => s + i.quantity, 0);
    return {
      ...this.toRow(o, itemCount),
      items: o.items.map((i) => ({
        bookId: i.bookId,
        title: i.titleSnapshot,
        coverUrl: i.coverSnapshot,
        unitPrice: i.unitPrice,
        quantity: i.quantity,
        lineTotal: i.lineTotal,
      })),
      recipientPhone: o.recipientPhone,
      shipAddressLine: o.shipAddressLine,
      note: o.note,
      subtotal: o.subtotal,
      discountAmount: o.discountAmount,
      shippingFee: o.shippingFee,
      couponCode: o.couponCode,
      payment: o.payment
        ? {
            method: o.payment.method,
            amount: o.payment.amount,
            status: o.payment.status,
            transferRef: o.payment.transferRef,
            qrCodeUrl: o.payment.qrCodeUrl,
            expiresAt: o.payment.expiresAt,
            paidAt: o.payment.paidAt,
            gatewayTransactionId: o.payment.gatewayTransactionId,
          }
        : null,
      returnRequest: o.returnRequest
        ? {
            id: o.returnRequest.id,
            status: o.returnRequest.status,
            refundAmount: o.returnRequest.refundAmount,
            createdAt: o.returnRequest.createdAt,
          }
        : null,
      paidAt: o.paidAt,
      confirmedAt: o.confirmedAt,
      shippedAt: o.shippedAt,
      refusedAt: o.refusedAt,
      deliveredAt: o.deliveredAt,
      completedAt: o.completedAt,
      cancelledAt: o.cancelledAt,
      returnedAt: o.returnedAt,
    };
  }

  async history(id: string) {
    if (!(await this.orders.existsBy({ id }))) {
      throw new NotFoundException('Không tìm thấy đơn hàng');
    }
    const rows = await this.db.getRepository(OrderStatusHistory).find({
      where: { orderId: id },
      relations: { actor: true },
      order: { createdAt: 'ASC', id: 'ASC' },
    });
    return rows.map((h) => ({
      id: h.id,
      fromStatus: h.fromStatus,
      toStatus: h.toStatus,
      actorType: h.actorType,
      actorId: h.actorId,
      actorName: h.actor?.fullName ?? null,
      note: h.note,
      createdAt: h.createdAt,
    }));
  }

  /**
   * Chuyển trạng thái trong một transaction, UPDATE có điều kiện `status = <cũ>` chống race.
   * Tác động kèm theo (bảng 3.1): COD `delivered` → payments success + paid_at; tăng sold_count;
   * đơn guest `delivered` → `completed` ngay trong cùng transaction.
   * `previousStatus` là trạng thái UPDATE đã thực sự rời khỏi (cho audit `old_values`).
   */
  async updateStatus(id: string, dto: UpdateOrderStatusDto, adminId: string) {
    const target = dto.status as OrderStatus;
    const requiredFrom = ADMIN_TRANSITIONS[target];
    if (!requiredFrom) throw validationError('status', 'Trạng thái đích không hợp lệ');

    const mails: { to: string; orderCode: string; statusLabel: string; note?: string }[] = [];

    await this.db.transaction(async (em) => {
      const o = await em
        .getRepository(Order)
        .findOne({ where: { id }, relations: { user: true } });
      if (!o) throw new NotFoundException('Không tìm thấy đơn hàng');
      if (o.status !== requiredFrom) {
        throw validationError(
          'status',
          `Không thể chuyển từ ${o.status} sang ${target} (yêu cầu đơn đang ${requiredFrom})`,
        );
      }
      if (target === OrderStatus.Completed) {
        const [{ n }] = (await em.query(
          "select count(*)::int as n from return_requests where order_id = $1 and status in ('requested','approved')",
          [id],
        )) as [{ n: number }];
        if (n > 0) {
          throw validationError('status', 'Đơn còn yêu cầu trả hàng đang xử lý, không thể hoàn tất');
        }
      }

      await this.move(em, o, requiredFrom, target, ActorType.Admin, adminId, dto.note ?? null);

      if (target === OrderStatus.Delivered) {
        // COD: thu tiền khi giao xong.
        if (o.paymentMethod === PaymentMethod.Cod) {
          await em.query(
            `update payments set status = $1, paid_at = now() where order_id = $2 and method = 'cod' and status = 'pending'`,
            [PaymentStatus.Success, id],
          );
          await em.query('update orders set paid_at = now() where id = $1', [id]);
        }
        // sold_count tăng ở service layer, không trigger.
        await em.query(
          `update books b set sold_count = b.sold_count + i.qty
           from (select book_id, sum(quantity)::int as qty from order_items where order_id = $1 group by book_id) i
           where b.id = i.book_id`,
          [id],
        );
        // Đơn guest: delivered → completed ngay trong cùng transaction.
        if (!o.userId) {
          await this.move(
            em,
            o,
            OrderStatus.Delivered,
            OrderStatus.Completed,
            ActorType.System,
            null,
            'Đơn guest hoàn tất ngay khi giao xong',
          );
          mails.push({
            to: o.guestEmail as string,
            orderCode: o.code,
            statusLabel: ORDER_STATUS_LABELS[OrderStatus.Completed],
          });
        }
      }

      const email = o.user?.email ?? o.guestEmail;
      if (email) {
        mails.unshift({
          to: email,
          orderCode: o.code,
          statusLabel: ORDER_STATUS_LABELS[target],
          note: dto.note,
        });
      }
    });

    // Chỉ gửi email sau khi commit thành công.
    for (const m of mails) {
      try {
        await this.mail.send('order-status', m.to, {
          orderCode: m.orderCode,
          statusLabel: m.statusLabel,
          note: m.note,
        });
      } catch {
        // Email lỗi không làm hỏng thao tác; BullMQ/worker sẽ ghi nhận riêng.
      }
    }
    // `move` chỉ thành công khi đơn đang đúng `requiredFrom`, nên đó chính là trạng thái cũ.
    return { previousStatus: requiredFrom, order: await this.detail(id) };
  }

  /** UPDATE có điều kiện + ghi order_status_history; 0 rows = thao tác song song thắng trước. */
  private async move(
    em: { query: (sql: string, params?: unknown[]) => Promise<unknown> },
    o: Order,
    from: OrderStatus,
    to: OrderStatus,
    actorType: ActorType,
    actorId: string | null,
    note: string | null,
  ) {
    const tsColumn = TIMESTAMP_COLUMNS[to];
    const rows = (await em.query(
      `with moved as (update orders set status = $1${tsColumn ? `, ${tsColumn} = now()` : ''} where id = $2 and status = $3 returning id) select id from moved`,
      [to, o.id, from],
    )) as unknown[];
    if (!Array.isArray(rows) || rows.length === 0) {
      throw validationError('status', 'Trạng thái đơn vừa bị thay đổi bởi thao tác khác, tải lại và thử lại');
    }
    await em.query(
      'insert into order_status_history(order_id, from_status, to_status, actor_type, actor_id, note) values ($1,$2,$3,$4,$5,$6)',
      [o.id, from, to, actorType, actorId, note],
    );
  }

  /** Lịch sử đơn của một khách (trang Customer Detail). */
  async ordersOfUser(userId: string, q: { page: number; limit: number; skip: number }) {
    const [rows, total] = await this.orders
      .createQueryBuilder('o')
      .leftJoinAndSelect('o.payment', 'p')
      .where('o.userId = :userId', { userId })
      .orderBy('o.createdAt', 'DESC')
      .addOrderBy('o.id', 'ASC')
      .skip(q.skip)
      .take(q.limit)
      .getManyAndCount();
    const sums = rows.length
      ? ((await this.db.query(
          'select order_id, sum(quantity)::int as qty from order_items where order_id = any($1) group by order_id',
          [rows.map((o) => o.id)],
        )) as { order_id: string; qty: number }[])
      : [];
    const qtyMap = new Map(sums.map((s) => [s.order_id, s.qty]));
    return toPage(
      rows.map((o) => {
        const row = this.toRow(o, qtyMap.get(o.id) ?? 0);
        return { ...row, customer: undefined } as Omit<typeof row, 'customer'>;
      }),
      total,
      q,
    );
  }

  /** Tổng quan mua hàng của một khách: totalSpent chỉ tính đơn `completed`. */
  async userStats(userId: string) {
    const [row] = (await this.db.query(
      `select count(*)::int as order_count,
              coalesce(sum(total_amount) filter (where status = 'completed'), 0)::bigint as total_spent,
              count(*) filter (where status = 'completed')::int as completed_count,
              max(created_at) as last_order_at
       from orders where user_id = $1`,
      [userId],
    )) as {
      order_count: number;
      total_spent: string;
      completed_count: number;
      last_order_at: Date | null;
    }[];
    return {
      orderCount: row.order_count,
      completedCount: row.completed_count,
      totalSpent: Number(row.total_spent),
      lastOrderAt: row.last_order_at,
    };
  }

  private toRow(o: Order, itemCount: number) {
    return {
      id: o.id,
      code: o.code,
      status: o.status,
      paymentMethod: o.paymentMethod,
      paymentStatus: o.payment?.status ?? PaymentStatus.Pending,
      customer: {
        userId: o.userId,
        fullName: o.user?.fullName ?? null,
        email: o.user?.email ?? o.guestEmail ?? '',
      },
      recipientName: o.recipientName,
      itemCount,
      totalAmount: o.totalAmount,
      createdAt: o.createdAt,
    };
  }
}
