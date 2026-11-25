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
import { numberTransformer } from './transformers';
import { Order } from './order.entity';
import { Book } from './book.entity';

@Entity('order_items')
@Index('idx_order_items_order', ['orderId'])
@Index('idx_order_items_book', ['bookId'])
export class OrderItem {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'order_id', type: 'uuid' })
  orderId: string;

  @ManyToOne(() => Order, (o) => o.items, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'order_id' })
  order: Relation<Order>;

  @Column({ name: 'book_id', type: 'uuid' })
  bookId: string;

  @ManyToOne(() => Book)
  @JoinColumn({ name: 'book_id' })
  book: Relation<Book>;

  @Column({ name: 'title_snapshot', type: 'varchar', length: 255 })
  titleSnapshot: string;

  @Column({ name: 'cover_snapshot', type: 'text', nullable: true })
  coverSnapshot: string | null;

  /** Giá tại thời điểm mua. */
  @Column({ name: 'unit_price', type: 'bigint', transformer: numberTransformer })
  unitPrice: number;

  @Column({ type: 'int' })
  quantity: number;

  /** = unitPrice × quantity. */
  @Column({ name: 'line_total', type: 'bigint', transformer: numberTransformer })
  lineTotal: number;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;
}
