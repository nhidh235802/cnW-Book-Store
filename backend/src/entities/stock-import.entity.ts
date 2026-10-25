import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
  type Relation,
} from 'typeorm';
import { numberTransformer } from './transformers';
import { User } from './user.entity';
import { StockImportItem } from './stock-import-item.entity';

@Entity('stock_imports')
export class StockImport {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'supplier_name', type: 'varchar', length: 150, nullable: true })
  supplierName: string | null;

  @Column({ type: 'text', nullable: true })
  note: string | null;

  @Column({
    name: 'total_cost',
    type: 'bigint',
    default: 0,
    transformer: numberTransformer,
  })
  totalCost: number;

  @Column({ name: 'created_by', type: 'uuid', nullable: true })
  createdById: string | null;

  @ManyToOne(() => User)
  @JoinColumn({ name: 'created_by' })
  createdBy: Relation<User> | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @OneToMany(() => StockImportItem, (i) => i.stockImport)
  items: Relation<StockImportItem[]>;
}
