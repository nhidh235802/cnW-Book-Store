import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  type Relation,
  UpdateDateColumn,
} from 'typeorm';
import { ComplaintStatus, ComplaintType } from './enums';
import { User } from './user.entity';
import { Order } from './order.entity';

@Entity('complaints')
@Index('idx_complaints_user', ['userId', 'createdAt'])
@Index('idx_complaints_status', ['status', 'createdAt'])
export class Complaint {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  /** DB tự sinh dạng `KN{YYMMDD}{6 số}`; không gửi khi insert. */
  @Column({
    type: 'varchar',
    length: 20,
    unique: true,
    insert: false,
    update: false,
  })
  code: string;

  @Column({ name: 'user_id', type: 'uuid' })
  userId: string;

  @ManyToOne(() => User, (u) => u.complaints)
  @JoinColumn({ name: 'user_id' })
  user: Relation<User>;

  // DB có FK ghép (order_id, user_id) → orders(id, user_id): chỉ khiếu nại đơn của mình.
  @Column({ name: 'order_id', type: 'uuid', nullable: true })
  orderId: string | null;

  @ManyToOne(() => Order, (o) => o.complaints)
  @JoinColumn({ name: 'order_id' })
  order: Relation<Order> | null;

  @Column({ type: 'enum', enum: ComplaintType, enumName: 'complaint_type' })
  type: ComplaintType;

  @Column({ type: 'varchar', length: 200 })
  subject: string;

  @Column({ type: 'text' })
  content: string;

  @Column({ name: 'image_urls', type: 'text', array: true, nullable: true })
  imageUrls: string[] | null;

  @Column({
    type: 'enum',
    enum: ComplaintStatus,
    enumName: 'complaint_status',
    default: ComplaintStatus.New,
  })
  status: ComplaintStatus;

  /** Phản hồi của admin. */
  @Column({ name: 'resolution_note', type: 'text', nullable: true })
  resolutionNote: string | null;

  @Column({ name: 'resolved_at', type: 'timestamptz', nullable: true })
  resolvedAt: Date | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
}
