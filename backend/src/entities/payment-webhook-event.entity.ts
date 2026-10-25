import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  type Relation,
} from 'typeorm';
import { WebhookResult } from './enums';
import { numberTransformer } from './transformers';
import { Order } from './order.entity';

// Ghi qua hàm SQL record_payment_webhook_event(...), không insert trực tiếp.
@Entity('payment_webhook_events')
@Index('idx_payment_webhook_events_order', ['orderId'])
export class PaymentWebhookEvent {
  /** bigint identity: pg trả về string. */
  @PrimaryGeneratedColumn('identity', {
    type: 'bigint',
    generatedIdentity: 'ALWAYS',
  })
  id: string;

  @Column({
    name: 'gateway_transaction_id',
    type: 'varchar',
    length: 100,
    unique: true,
  })
  gatewayTransactionId: string;

  @Column({ name: 'transfer_ref', type: 'varchar', length: 50, nullable: true })
  transferRef: string | null;

  /** Số tiền thực nhận. */
  @Column({ type: 'bigint', transformer: numberTransformer })
  amount: number;

  /** Null nếu không khớp đơn. */
  @Column({ name: 'order_id', type: 'uuid', nullable: true })
  orderId: string | null;

  @ManyToOne(() => Order, { onDelete: 'SET NULL' })
  @JoinColumn({ name: 'order_id' })
  order: Relation<Order> | null;

  @Column({ type: 'varchar', length: 20 })
  result: WebhookResult;

  @Column({ type: 'jsonb' })
  payload: Record<string, unknown>;

  @CreateDateColumn({ name: 'received_at', type: 'timestamptz' })
  receivedAt: Date;

  @Column({
    name: 'last_received_at',
    type: 'timestamptz',
    default: () => 'now()',
  })
  lastReceivedAt: Date;

  @Column({ name: 'receipt_count', type: 'int', default: 1 })
  receiptCount: number;
}
