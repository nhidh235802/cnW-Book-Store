import {
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DataSource, In } from 'typeorm';
import {
  ActorType,
  Order,
  OrderStatus,
  OrderStatusHistory,
  ReturnRequest,
  ReturnStatus,
} from '../entities';
import { toPage } from '../common/dto/page.dto';
import { paymentWindow } from '../checkout/checkout.service';
import { SettingsService } from '../settings/settings.service';
import { MailService } from '../mail/mail.service';
import { paymentSimulatorEnabled } from '../payments/payments.config';
import { MemberOrdersQueryDto, TransactionsQueryDto } from './member.dto';

export function orderActions(
  o: Pick<Order, 'userId' | 'status' | 'deliveredAt'>,
  r: Pick<ReturnRequest, 'status'> | null | undefined,
  days: number,
  now = Date.now(),
) {
  const returnDeadline = o.deliveredAt
    ? new Date(o.deliveredAt.getTime() + days * 86400000)
    : null;
  const delivered = !!o.userId && o.status === OrderStatus.Delivered;
  return {
    returnDeadline,
    canRequestReturn:
      delivered && !r && !!returnDeadline && now < returnDeadline.getTime(),
    canComplete: delivered && (!r || r.status === ReturnStatus.Rejected),
    needsRefundForm: r?.status === ReturnStatus.Approved,
  };
}

@Injectable()
export class MemberOrdersService {
  private readonly logger = new Logger(MemberOrdersService.name);
  constructor(
    private readonly db: DataSource,
    private readonly settings: SettingsService,
    private readonly mail: MailService,
    private readonly config: ConfigService,
  ) {}

  async list(userId: string, q: MemberOrdersQueryDto) {
    const [rows, total] = await this.db.getRepository(Order).findAndCount({
      where: {
        userId,
        ...(q.status ? { status: q.status } : {}),
        ...(q.paymentMethod ? { paymentMethod: q.paymentMethod } : {}),
      },
      relations: { payment: true, returnRequest: true, items: true },
      order: {
        createdAt: q.sort === 'created_asc' ? 'ASC' : 'DESC',
        id: 'ASC',
      },
      skip: q.skip,
      take: q.limit,
    });
    const days = await this.settings.returnWindowDays();
    return toPage(
      rows.map((o) => this.view(o, days)),
      total,
      q,
    );
  }
  async detail(userId: string, code: string) {
    const o = await this.db.getRepository(Order).findOne({
      where: { userId, code },
      relations: { payment: true, items: true, returnRequest: true },
    });
    if (!o) throw new NotFoundException('Không tìm thấy đơn hàng');
    const timeline = await this.db.getRepository(OrderStatusHistory).find({
      where: { orderId: o.id },
      order: { createdAt: 'ASC', id: 'ASC' },
    });
    return {
      ...this.view(o, await this.settings.returnWindowDays()),
      timeline: timeline.map((h) => ({ status: h.toStatus, at: h.createdAt })),
    };
  }
  private view(o: Order, days: number) {
    const p = o.payment;
    const qrExpired = p ? paymentWindow(p.expiresAt, p.status) : false;
    return {
      orderId: o.id,
      orderNumber: o.code,
      status: o.status,
      createdAt: o.createdAt,
      recipientName: o.recipientName,
      recipientPhone: o.recipientPhone,
      shippingAddress: o.shipAddressLine,
      note: o.note,
      subtotal: o.subtotal,
      discountAmount: o.discountAmount,
      shippingFee: o.shippingFee,
      totalAmount: o.totalAmount,
      method: o.paymentMethod,
      paymentStatus: p?.status ?? null,
      transferRef: p?.transferRef ?? null,
      expiresAt: p?.expiresAt ?? null,
      qrExpired,
      qrCodeUrl: qrExpired ? null : (p?.qrCodeUrl ?? null),
      paymentSimulator: paymentSimulatorEnabled(this.config),
      deliveredAt: o.deliveredAt,
      completedAt: o.completedAt,
      items: o.items.map((i) => ({
        bookId: i.bookId,
        title: i.titleSnapshot,
        coverUrl: i.coverSnapshot,
        quantity: i.quantity,
        unitPrice: i.unitPrice,
        lineTotal: i.lineTotal,
      })),
      returnRequest: o.returnRequest
        ? {
            id: o.returnRequest.id,
            status: o.returnRequest.status,
            refundAmount: o.returnRequest.refundAmount,
          }
        : null,
      ...orderActions(o, o.returnRequest, days),
    };
  }
  async complete(userId: string, code: string) {
    const result = await this.db.transaction(async (em) => {
      const o = await em.getRepository(Order).findOne({
        where: { userId, code },
        lock: { mode: 'pessimistic_write' },
      });
      if (!o) throw new NotFoundException('Không tìm thấy đơn hàng');
      if (o.status === OrderStatus.Completed) return null;
      if (o.status !== OrderStatus.Delivered)
        throw new ConflictException('Chỉ hoàn tất đơn đã giao');
      if (
        await em.getRepository(ReturnRequest).existsBy({
          orderId: o.id,
          status: In([ReturnStatus.Requested, ReturnStatus.Approved]),
        })
      )
        throw new ConflictException('Yêu cầu trả hàng đang được xử lý');
      await em.getRepository(Order).update(o.id, {
        status: OrderStatus.Completed,
        completedAt: new Date(),
      });
      await em.getRepository(OrderStatusHistory).insert({
        orderId: o.id,
        fromStatus: o.status,
        toStatus: OrderStatus.Completed,
        actorType: ActorType.User,
        actorId: userId,
        note: 'Khách xác nhận hoàn tất',
      });
      return em.query('select email from users where id = $1', [
        userId,
      ]) as Promise<{ email: string }[]>;
    });
    if (result?.[0]) {
      try {
        await this.mail.send('order-status', result[0].email, {
          orderCode: code,
          statusLabel: 'Hoàn tất',
        });
      } catch {
        this.logger.warn(
          `Không đưa được email hoàn tất đơn ${code} vào hàng đợi`,
        );
      }
    }
    return this.detail(userId, code);
  }
  async transactions(userId: string, q: TransactionsQueryDto) {
    // A refund is a separate event, not a replacement for the original payment amount.
    const union = `select p.id, 'payment'::text as kind, o.id as "orderId", o.code as "orderCode", p.amount, p.status::text, p.method::text, coalesce(p.paid_at,p.created_at) as at from payments p join orders o on o.id=p.order_id where o.user_id=$1
      union all select r.id, 'refund', o.id, o.code, r.refund_amount, r.status::text, null, coalesce(r.refund_transferred_at,r.reviewed_at,r.created_at) from return_requests r join orders o on o.id=r.order_id where r.user_id=$1 and r.status in ('approved','completed')`;
    return this.db.transaction('REPEATABLE READ', async (em) => {
      const filter = q.kind ? 'where kind=$2' : '';
      const args: unknown[] = q.kind ? [userId, q.kind] : [userId];
      const [count] = await em.query(
        `select count(*)::int as total from (${union}) t ${filter}`,
        args,
      );
      const n = args.length;
      const rows = await em.query(
        `select * from (${union}) t ${filter} order by at ${q.sort === 'created_asc' ? 'asc' : 'desc'}, kind, id limit $${n + 1} offset $${n + 2}`,
        [...args, q.limit, q.skip],
      );
      return toPage(
        rows.map((r: { amount: string }) => ({
          ...r,
          amount: Number(r.amount),
        })),
        count.total,
        q,
      );
    });
  }
}
