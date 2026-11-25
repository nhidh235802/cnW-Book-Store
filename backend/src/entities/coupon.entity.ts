import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
  type Relation,
  UpdateDateColumn,
} from 'typeorm';
import { DiscountType, PaymentMethod } from './enums';
import { numberTransformer } from './transformers';
import { User } from './user.entity';
import { CouponUsage } from './coupon-usage.entity';

@Entity('coupons')
export class Coupon {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  /** Chữ hoa. */
  @Column({ type: 'varchar', length: 30, unique: true })
  code: string;

  @Column({ type: 'text', nullable: true })
  description: string | null;

  @Column({
    name: 'discount_type',
    type: 'enum',
    enum: DiscountType,
    enumName: 'discount_type',
  })
  discountType: DiscountType;

  /** `percent`: 1–100; `fixed`: số tiền VND. */
  @Column({
    name: 'discount_value',
    type: 'bigint',
    transformer: numberTransformer,
  })
  discountValue: number;

  /** Trần giảm khi giảm theo phần trăm. */
  @Column({
    name: 'max_discount',
    type: 'bigint',
    nullable: true,
    transformer: numberTransformer,
  })
  maxDiscount: number | null;

  @Column({
    name: 'min_order_amount',
    type: 'bigint',
    default: 0,
    transformer: numberTransformer,
  })
  minOrderAmount: number;

  /** Null = áp dụng mọi phương thức. */
  @Column({
    name: 'payment_method',
    type: 'enum',
    enum: PaymentMethod,
    enumName: 'payment_method',
    nullable: true,
  })
  paymentMethod: PaymentMethod | null;

  @Column({ name: 'starts_at', type: 'timestamptz' })
  startsAt: Date;

  @Column({ name: 'ends_at', type: 'timestamptz' })
  endsAt: Date;

  /** Null = không giới hạn. */
  @Column({ name: 'usage_limit', type: 'int', nullable: true })
  usageLimit: number | null;

  @Column({ name: 'per_user_limit', type: 'int', default: 1 })
  perUserLimit: number;

  @Column({ name: 'used_count', type: 'int', default: 0 })
  usedCount: number;

  @Column({ name: 'is_active', type: 'boolean', default: true })
  isActive: boolean;

  @Column({ name: 'created_by', type: 'uuid', nullable: true })
  createdById: string | null;

  @ManyToOne(() => User)
  @JoinColumn({ name: 'created_by' })
  createdBy: Relation<User> | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;

  @OneToMany(() => CouponUsage, (u) => u.coupon)
  usages: Relation<CouponUsage[]>;
}
