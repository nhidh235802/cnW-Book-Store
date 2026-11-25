import {
  Column,
  CreateDateColumn,
  DeleteDateColumn,
  Entity,
  Index,
  OneToMany,
  OneToOne,
  PrimaryGeneratedColumn,
  type Relation,
  UpdateDateColumn,
} from 'typeorm';
import { UserRole, UserStatus } from './enums';
import { Address } from './address.entity';
import { UserBankAccount } from './user-bank-account.entity';
import { Cart } from './cart.entity';
import { Order } from './order.entity';
import { Review } from './review.entity';
import { Complaint } from './complaint.entity';
import { Favorite } from './favorite.entity';

@Entity('users')
// Email chỉ duy nhất giữa các tài khoản chưa xóa mềm.
@Index('uq_users_email_active', ['email'], {
  unique: true,
  where: '"deleted_at" IS NULL',
})
export class User {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'citext' })
  email: string;

  @Column({ name: 'password_hash', type: 'text', select: false })
  passwordHash: string;

  @Column({ name: 'full_name', type: 'varchar', length: 100 })
  fullName: string;

  @Column({ type: 'varchar', length: 15, nullable: true })
  phone: string | null;

  @Column({ name: 'avatar_url', type: 'text', nullable: true })
  avatarUrl: string | null;

  @Column({ name: 'birth_date', type: 'date', nullable: true })
  birthDate: string | null;

  @Column({
    type: 'enum',
    enum: UserRole,
    enumName: 'user_role',
    default: UserRole.User,
  })
  role: UserRole;

  @Column({
    type: 'enum',
    enum: UserStatus,
    enumName: 'user_status',
    default: UserStatus.Unverified,
  })
  status: UserStatus;

  @Column({ name: 'email_verified_at', type: 'timestamptz', nullable: true })
  emailVerifiedAt: Date | null;

  @Column({ name: 'locked_until', type: 'timestamptz', nullable: true })
  lockedUntil: Date | null;

  @Column({ name: 'last_login_at', type: 'timestamptz', nullable: true })
  lastLoginAt: Date | null;

  @DeleteDateColumn({ name: 'deleted_at', type: 'timestamptz' })
  deletedAt: Date | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;

  @OneToMany(() => Address, (a) => a.user)
  addresses: Relation<Address[]>;

  @OneToMany(() => UserBankAccount, (b) => b.user)
  bankAccounts: Relation<UserBankAccount[]>;

  @OneToOne(() => Cart, (c) => c.user)
  cart: Relation<Cart>;

  @OneToMany(() => Order, (o) => o.user)
  orders: Relation<Order[]>;

  @OneToMany(() => Review, (r) => r.user)
  reviews: Relation<Review[]>;

  @OneToMany(() => Complaint, (c) => c.user)
  complaints: Relation<Complaint[]>;

  @OneToMany(() => Favorite, (f) => f.user)
  favorites: Relation<Favorite[]>;
}
