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
} from 'typeorm';
import { numberTransformer } from './transformers';
import { Coupon } from './coupon.entity';
import { User } from './user.entity';
import { Order } from './order.entity';

@Entity('coupon_usages')
@Index('idx_coupon_usages_coupon_user', ['couponId', 'userId'])
export class CouponUsage {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'coupon_id', type: 'uuid' })
  couponId: string;

  @ManyToOne(() => Coupon, (c) => c.usages)
  @JoinColumn({ name: 'coupon_id' })
  coupon: Relation<Coupon>;

  @Column({ name: 'user_id', type: 'uuid' })
  userId: string;

  @ManyToOne(() => User)
  @JoinColumn({ name: 'user_id' })
  user: Relation<User>;

  // DB có FK ghép (order_id, user_id) → orders(id, user_id) để đúng chủ đơn.
  @Column({ name: 'order_id', type: 'uuid', unique: true })
  orderId: string;

  @OneToOne(() => Order, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'order_id' })
  order: Relation<Order>;

  @Column({
    name: 'discount_amount',
    type: 'bigint',
    transformer: numberTransformer,
  })
  discountAmount: number;

  /** Đặt khi đơn banking tự hủy để hoàn lượt dùng. */
  @Column({ name: 'released_at', type: 'timestamptz', nullable: true })
  releasedAt: Date | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;
}
