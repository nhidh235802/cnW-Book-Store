import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  OneToOne,
  PrimaryGeneratedColumn,
  type Relation,
  UpdateDateColumn,
} from 'typeorm';
import { PaymentMethod, PaymentStatus } from './enums';
import { numberTransformer } from './transformers';
import { Order } from './order.entity';

@Entity('payments')
@Index('idx_payments_pending_expiry', ['expiresAt'], {
  where: `"method" = 'banking' AND "status" IN ('pending', 'failed')`,
})
export class Payment {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'order_id', type: 'uuid', unique: true })
  orderId: string;

  @OneToOne(() => Order, (o) => o.payment, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'order_id' })
  order: Relation<Order>;

  @Column({ type: 'enum', enum: PaymentMethod, enumName: 'payment_method' })
  method: PaymentMethod;

  /** Số tiền phải trả (= orders.totalAmount), không phải số tiền webhook nhận. */
  @Column({ type: 'bigint', transformer: numberTransformer })
  amount: number;

  @Column({
    type: 'enum',
    enum: PaymentStatus,
    enumName: 'payment_status',
    default: PaymentStatus.Pending,
  })
  status: PaymentStatus;

  /** Banking: nội dung chuyển khoản (= orders.code). */
  @Column({
    name: 'transfer_ref',
    type: 'varchar',
    length: 50,
    unique: true,
    nullable: true,
  })
  transferRef: string | null;

  @Column({ name: 'qr_code_url', type: 'text', nullable: true })
  qrCodeUrl: string | null;

  @Column({ name: 'expires_at', type: 'timestamptz', nullable: true })
  expiresAt: Date | null;

  @Column({ name: 'webhook_received_at', type: 'timestamptz', nullable: true })
  webhookReceivedAt: Date | null;

  @Column({
    name: 'gateway_transaction_id',
    type: 'varchar',
    length: 100,
    unique: true,
    nullable: true,
  })
  gatewayTransactionId: string | null;

  @Column({ name: 'paid_at', type: 'timestamptz', nullable: true })
  paidAt: Date | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
}
