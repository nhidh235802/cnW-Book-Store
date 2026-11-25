import {
  Column,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  type Relation,
} from 'typeorm';
import { numberTransformer } from './transformers';
import { StockImport } from './stock-import.entity';
import { Book } from './book.entity';

@Entity('stock_import_items')
@Index('idx_stock_import_items_import', ['importId'])
@Index('idx_stock_import_items_book', ['bookId'])
export class StockImportItem {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'import_id', type: 'uuid' })
  importId: string;

  @ManyToOne(() => StockImport, (s) => s.items, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'import_id' })
  stockImport: Relation<StockImport>;

  @Column({ name: 'book_id', type: 'uuid' })
  bookId: string;

  @ManyToOne(() => Book)
  @JoinColumn({ name: 'book_id' })
  book: Relation<Book>;

  @Column({ type: 'int' })
  quantity: number;

  @Column({
    name: 'unit_cost',
    type: 'bigint',
    default: 0,
    transformer: numberTransformer,
  })
  unitCost: number;
}
