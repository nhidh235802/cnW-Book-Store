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
import { StockMovementRefType, StockMovementType } from './enums';
import { Book } from './book.entity';
import { User } from './user.entity';

@Entity('stock_movements')
@Index('idx_stock_movements_book', ['bookId', 'createdAt'])
export class StockMovement {
  /** bigint identity: pg trả về string. */
  @PrimaryGeneratedColumn('identity', {
    type: 'bigint',
    generatedIdentity: 'ALWAYS',
  })
  id: string;

  @Column({ name: 'book_id', type: 'uuid' })
  bookId: string;

  @ManyToOne(() => Book)
  @JoinColumn({ name: 'book_id' })
  book: Relation<Book>;

  @Column({ type: 'enum', enum: StockMovementType, enumName: 'stock_movement_type' })
  type: StockMovementType;

  /** `sale` < 0; `import`, `cancel_release`, `return`, `refused_return` > 0; `adjustment` ≠ 0. */
  @Column({ type: 'int' })
  quantity: number;

  @Column({ name: 'stock_after', type: 'int' })
  stockAfter: number;

  @Column({ name: 'ref_type', type: 'varchar', length: 20, nullable: true })
  refType: StockMovementRefType | null;

  @Column({ name: 'ref_id', type: 'uuid', nullable: true })
  refId: string | null;

  @Column({ type: 'text', nullable: true })
  note: string | null;

  @Column({ name: 'created_by', type: 'uuid', nullable: true })
  createdById: string | null;

  @ManyToOne(() => User)
  @JoinColumn({ name: 'created_by' })
  createdBy: Relation<User> | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;
}
