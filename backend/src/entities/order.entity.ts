import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  OneToMany,
  OneToOne,
  PrimaryGeneratedColumn,
  type Relation,
  Unique,
  UpdateDateColumn,
} from 'typeorm';
import { OrderStatus, PaymentMethod } from './enums';
import { numberTransformer } from './transformers';
import { User } from './user.entity';
import { Coupon } from './coupon.entity';
import { OrderItem } from './order-item.entity';
import { OrderStatusHistory } from './order-status-history.entity';
import { Payment } from './payment.entity';
import { ReturnRequest } from './return-request.entity';
import { Complaint } from './complaint.entity';

@Entity('orders')
@Unique('uq_orders_user_idempotency', ['userId', 'idempotencyKey'])
// Đơn guest (user_id null) không chống trùng được bằng unique ở trên.
@Index('uq_orders_guest_idempotency', ['idempotencyKey'], {
  unique: true,
  where: '"user_id" IS NULL',
})
@Index('idx_orders_status_created', ['status', 'createdAt'])
@Index('idx_orders_user_created', ['userId', 'createdAt'])
@Index('idx_orders_coupon', ['couponId'])
export class Order {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  /** DB tự sinh dạng `DH{YYMMDD}{6 số}`; không gửi khi insert. */
  @Column({
    type: 'varchar',
    length: 20,
    unique: true,
    insert: false,
    update: false,
  })
  code: string;

  /** Null = đơn guest. */
  @Column({ name: 'user_id', type: 'uuid', nullable: true })
  userId: string | null;

  @ManyToOne(() => User, (u) => u.orders)
  @JoinColumn({ name: 'user_id' })
  user: Relation<User> | null;

  /** Bắt buộc với đơn guest. */
  @Column({ name: 'guest_email', type: 'citext', nullable: true })
  guestEmail: string | null;

  /** Trigger DB chọn trạng thái ban đầu theo phương thức thanh toán; không gửi khi insert. */
  @Column({
    type: 'enum',
    enum: OrderStatus,
    enumName: 'order_status',
    insert: false,
  })
  status: OrderStatus;

  @Column({
    name: 'payment_method',
    type: 'enum',
    enum: PaymentMethod,
    enumName: 'payment_method',
  })
  paymentMethod: PaymentMethod;

  @Column({ name: 'idempotency_key', type: 'varchar', length: 64 })
  idempotencyKey: string;

  @Column({ name: 'recipient_name', type: 'varchar', length: 100 })
  recipientName: string;

  @Column({ name: 'recipient_phone', type: 'varchar', length: 15 })
  recipientPhone: string;

  @Column({ name: 'ship_address_line', type: 'varchar', length: 500 })
  shipAddressLine: string;

  @Column({ type: 'text', nullable: true })
  note: string | null;

  @Column({ type: 'bigint', transformer: numberTransformer })
  subtotal: number;

  @Column({
    name: 'discount_amount',
    type: 'bigint',
    default: 0,
    transformer: numberTransformer,
  })
  discountAmount: number;

  @Column({
    name: 'shipping_fee',
    type: 'bigint',
    transformer: numberTransformer,
  })
  shippingFee: number;

  /** = subtotal − discountAmount + shippingFee. */
  @Column({
    name: 'total_amount',
    type: 'bigint',
    transformer: numberTransformer,
  })
  totalAmount: number;

  @Column({ name: 'coupon_id', type: 'uuid', nullable: true })
  couponId: string | null;

  @ManyToOne(() => Coupon)
  @JoinColumn({ name: 'coupon_id' })
  coupon: Relation<Coupon> | null;

  @Column({ name: 'coupon_code', type: 'varchar', length: 30, nullable: true })
  couponCode: string | null;

  @Column({ name: 'paid_at', type: 'timestamptz', nullable: true })
  paidAt: Date | null;

  @Column({ name: 'confirmed_at', type: 'timestamptz', nullable: true })
  confirmedAt: Date | null;

  @Column({ name: 'shipped_at', type: 'timestamptz', nullable: true })
  shippedAt: Date | null;

  @Column({ name: 'refused_at', type: 'timestamptz', nullable: true })
  refusedAt: Date | null;

  @Column({ name: 'delivered_at', type: 'timestamptz', nullable: true })
  deliveredAt: Date | null;

  @Column({ name: 'completed_at', type: 'timestamptz', nullable: true })
  completedAt: Date | null;

  @Column({ name: 'cancelled_at', type: 'timestamptz', nullable: true })
  cancelledAt: Date | null;

  @Column({ name: 'returned_at', type: 'timestamptz', nullable: true })
  returnedAt: Date | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;

  @OneToMany(() => OrderItem, (i) => i.order)
  items: Relation<OrderItem[]>;

  @OneToMany(() => OrderStatusHistory, (h) => h.order)
  statusHistory: Relation<OrderStatusHistory[]>;

  @OneToOne(() => Payment, (p) => p.order)
  payment: Relation<Payment>;

  @OneToOne(() => ReturnRequest, (r) => r.order)
  returnRequest: Relation<ReturnRequest>;

  @OneToMany(() => Complaint, (c) => c.order)
  complaints: Relation<Complaint[]>;
}
