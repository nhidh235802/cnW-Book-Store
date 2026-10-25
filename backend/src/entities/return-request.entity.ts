import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  OneToOne,
  PrimaryGeneratedColumn,
  type Relation,
  UpdateDateColumn,
} from 'typeorm';
import { ReturnStatus } from './enums';
import { numberTransformer } from './transformers';
import { Order } from './order.entity';
import { User } from './user.entity';

@Entity('return_requests')
@Index('idx_return_requests_user', ['userId'])
export class ReturnRequest {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  // DB có FK ghép (order_id, user_id) → orders(id, user_id).
  @Column({ name: 'order_id', type: 'uuid', unique: true })
  orderId: string;

  @OneToOne(() => Order, (o) => o.returnRequest)
  @JoinColumn({ name: 'order_id' })
  order: Relation<Order>;

  @Column({ name: 'user_id', type: 'uuid' })
  userId: string;

  @ManyToOne(() => User)
  @JoinColumn({ name: 'user_id' })
  user: Relation<User>;

  @Column({ type: 'text' })
  reason: string;

  @Column({ name: 'image_urls', type: 'text', array: true, nullable: true })
  imageUrls: string[] | null;

  /** Khách cam kết chưa bóc seal; luôn true. */
  @Column({ name: 'seal_confirmed', type: 'boolean' })
  sealConfirmed: boolean;

  @Column({
    type: 'enum',
    enum: ReturnStatus,
    enumName: 'return_status',
    default: ReturnStatus.Requested,
  })
  status: ReturnStatus;

  /** = subtotal − discountAmount (không hoàn phí ship); tính khi admin duyệt. */
  @Column({
    name: 'refund_amount',
    type: 'bigint',
    nullable: true,
    transformer: numberTransformer,
  })
  refundAmount: number | null;

  // Ba cột bank cùng null hoặc cùng có giá trị.
  @Column({ name: 'bank_name', type: 'varchar', length: 100, nullable: true })
  bankName: string | null;

  @Column({
    name: 'bank_account_number',
    type: 'varchar',
    length: 30,
    nullable: true,
  })
  bankAccountNumber: string | null;

  @Column({
    name: 'bank_account_name',
    type: 'varchar',
    length: 100,
    nullable: true,
  })
  bankAccountName: string | null;

  @Column({ name: 'refund_transferred_at', type: 'timestamptz', nullable: true })
  refundTransferredAt: Date | null;

  @Column({ name: 'refund_transfer_note', type: 'text', nullable: true })
  refundTransferNote: string | null;

  @Column({ name: 'admin_note', type: 'text', nullable: true })
  adminNote: string | null;

  @Column({ name: 'reviewed_by', type: 'uuid', nullable: true })
  reviewedById: string | null;

  @ManyToOne(() => User)
  @JoinColumn({ name: 'reviewed_by' })
  reviewedBy: Relation<User> | null;

  @Column({ name: 'reviewed_at', type: 'timestamptz', nullable: true })
  reviewedAt: Date | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
}
