import { ConflictException, Injectable, Logger } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { DataSource, EntityManager } from 'typeorm';
import { ORDER_STATUS_LABELS } from '../admin/admin.util';
import { OrderStatus, PaymentStatus, WebhookResult } from '../entities';
import { MailService } from '../mail/mail.service';

export interface BankTransaction {
  gatewayTransactionId: string;
  /** Nội dung chuyển khoản (= orders.code). */
  transferRef: string | null;
  /** Số tiền thực nhận (VND). */
  amount: number;
  payload: Record<string, unknown>;
}

export interface BankTransactionResult {
  result: WebhookResult;
  /** Giao dịch đã nhận trước đó: chỉ tăng bộ đếm, không xử lý lại. */
  duplicate: boolean;
  /** Đơn vừa được giao dịch này chuyển sang `confirmed`. */
  confirmed: boolean;
}

type LockedOrder = {
  id: string;
  code: string;
  status: OrderStatus;
  total: string;
  email: string | null;
};

type PaymentState = { status: PaymentStatus; expired: boolean };

/** Quy tắc phân loại giao dịch banking (dbV2.md mục 3.2). */
export function classifyTransfer(
  order: { status: OrderStatus; total: number; expired: boolean } | undefined,
  amount: number,
): WebhookResult {
  if (!order) return WebhookResult.Unmatched;
  if (order.status === OrderStatus.Cancelled) return WebhookResult.Late;
  // Đơn đã thanh toán trước đó: chỉ ghi nhận để đối soát.
  if (order.status !== OrderStatus.PendingPayment)
    return WebhookResult.Overpaid;
  if (order.expired) return WebhookResult.Late;
  if (amount < order.total) return WebhookResult.Underpaid;
  return amount === order.total
    ? WebhookResult.Matched
    : WebhookResult.Overpaid;
}

const EXPIRED = 'Đã hết hạn thanh toán';

@Injectable()
export class PaymentsService {
  private readonly log = new Logger(PaymentsService.name);
  constructor(
    private readonly db: DataSource,
    private readonly mail: MailService,
  ) {}

  /**
   * Xử lý một giao dịch ngân hàng đã được xác thực. Webhook thật sau này chỉ cần thêm route
   * và kiểm tra chữ ký rồi gọi hàm này.
   */
  async applyBankTransaction(
    t: BankTransaction,
  ): Promise<BankTransactionResult> {
    const { outcome, order } = await this.db.transaction(async (em) => {
      const order = await this.lockOrder(em, t.transferRef);
      const payment = order && (await this.paymentState(em, order.id));
      const result = classifyTransfer(
        order && {
          status: order.status,
          total: Number(order.total),
          expired: payment!.expired,
        },
        t.amount,
      );
      const [event] = await em.query(
        'select is_new from public.record_payment_webhook_event($1,$2,$3,$4,$5,$6::jsonb)',
        [
          t.gatewayTransactionId,
          t.transferRef,
          t.amount,
          order?.id ?? null,
          result,
          JSON.stringify(t.payload),
        ],
      );
      const duplicate = !event.is_new;
      const confirmed =
        !duplicate &&
        order?.status === OrderStatus.PendingPayment &&
        (result === WebhookResult.Matched || result === WebhookResult.Overpaid);
      if (confirmed) await this.confirm(em, order.id, t.gatewayTransactionId);
      return { outcome: { result, duplicate, confirmed }, order };
    });

    // Chỉ gửi email sau khi commit thành công.
    if (outcome.confirmed && order?.email) {
      await this.mail
        .send('order-status', order.email, {
          orderCode: order.code,
          statusLabel: ORDER_STATUS_LABELS[OrderStatus.Confirmed],
        })
        .catch(() =>
          this.log.warn(
            `Chưa đưa được email xác nhận thanh toán đơn ${order.code} vào hàng đợi`,
          ),
        );
    }
    return outcome;
  }

  /** Nút "Pay" / "Simulate fail". Quyền xem đơn do controller kiểm tra trước. */
  async simulate(orderNumber: string, outcome: 'success' | 'fail') {
    if (outcome === 'fail') {
      await this.changeAwaiting(orderNumber, PaymentStatus.Failed);
      return;
    }
    const amount = await this.db.transaction(async (em) => {
      const { order, payment } = await this.lockBankOrder(em, orderNumber);
      // Bấm Pay lần nữa sau khi đã trả: không tạo thêm giao dịch.
      if (payment.status === PaymentStatus.Success) return null;
      this.assertAwaiting(order, payment);
      return Number(order.total);
    });
    if (amount === null) return;
    const { result } = await this.applyBankTransaction({
      gatewayTransactionId: `SIM-${randomUUID()}`,
      transferRef: orderNumber,
      amount,
      payload: { source: 'simulator' },
    });
    // Hết hạn đúng giữa lúc kiểm tra và lúc ghi nhận.
    if (result === WebhookResult.Late) throw new ConflictException(EXPIRED);
  }

  /** Thanh toán lại sau khi lỗi: `failed → pending`, giữ nguyên QR và `expires_at`. */
  async retry(orderNumber: string) {
    await this.changeAwaiting(orderNumber, PaymentStatus.Pending);
  }

  private async changeAwaiting(
    orderNumber: string,
    to: PaymentStatus.Pending | PaymentStatus.Failed,
  ) {
    await this.db.transaction(async (em) => {
      const { order, payment } = await this.lockBankOrder(em, orderNumber);
      this.assertAwaiting(order, payment);
      if (payment.status !== to)
        await em.query('update payments set status=$1 where order_id=$2', [
          to,
          order.id,
        ]);
    });
  }

  private assertAwaiting(order: LockedOrder, payment: PaymentState) {
    if (order.status !== OrderStatus.PendingPayment)
      throw new ConflictException('Đơn không còn chờ thanh toán');
    if (payment.expired) throw new ConflictException(EXPIRED);
  }

  private async lockOrder(
    em: EntityManager,
    code: string | null,
  ): Promise<LockedOrder | undefined> {
    const [order] = await em.query(
      `select o.id, o.code, o.status, o.total_amount as total, coalesce(u.email, o.guest_email)::text as email
       from orders o left join users u on u.id=o.user_id
       where o.code=$1 and o.payment_method='banking' for update of o`,
      [code],
    );
    return order;
  }

  /**
   * Phải là câu lệnh riêng SAU khi khóa đơn: join chung với `for update of o` có thể trả về
   * payment cũ nếu phải chờ khóa.
   */
  private async paymentState(
    em: EntityManager,
    orderId: string,
  ): Promise<PaymentState> {
    const [payment] = await em.query(
      'select status, expires_at <= now() as expired from payments where order_id=$1',
      [orderId],
    );
    return payment;
  }

  private async lockBankOrder(em: EntityManager, code: string) {
    const order = await this.lockOrder(em, code);
    if (!order)
      throw new ConflictException('Đơn không thanh toán bằng chuyển khoản');
    return { order, payment: await this.paymentState(em, order.id) };
  }

  /** Gọi khi đang giữ khóa đơn `pending_payment`. */
  private async confirm(
    em: EntityManager,
    orderId: string,
    gatewayTransactionId: string,
  ) {
    await em.query(
      `update payments set status='success', paid_at=now(), webhook_received_at=now(), gateway_transaction_id=$1 where order_id=$2`,
      [gatewayTransactionId, orderId],
    );
    await em.query(
      `update orders set status='confirmed', paid_at=now(), confirmed_at=now() where id=$1 and status='pending_payment'`,
      [orderId],
    );
    await em.query(
      `insert into order_status_history(order_id,from_status,to_status,actor_type,note) values($1,'pending_payment','confirmed','system','Đã nhận chuyển khoản')`,
      [orderId],
    );
  }
}
