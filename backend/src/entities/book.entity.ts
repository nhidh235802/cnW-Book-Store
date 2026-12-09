import {
  Column,
  CreateDateColumn,
  DeleteDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
  type Relation,
  UpdateDateColumn,
} from 'typeorm';
import { BookStatus } from './enums';
import { numberTransformer } from './transformers';
import { Publisher } from './publisher.entity';
import { BookAuthor } from './book-author.entity';
import { BookCategory } from './book-category.entity';
import { BookImage } from './book-image.entity';
import { Favorite } from './favorite.entity';
import { Review } from './review.entity';

@Entity('books')
@Index('idx_books_status', ['status', 'deletedAt'])
@Index('idx_books_publisher', ['publisherId'])
export class Book {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'varchar', length: 255 })
  title: string;

  @Column({ type: 'varchar', length: 280, unique: true })
  slug: string;

  @Column({ type: 'text', nullable: true })
  description: string | null;

  /** Giá niêm yết (VND). */
  @Column({ type: 'bigint', transformer: numberTransformer })
  price: number;

  /** Giá bán sau giảm (≤ price); null = không giảm. */
  @Column({
    name: 'sale_price',
    type: 'bigint',
    nullable: true,
    transformer: numberTransformer,
  })
  salePrice: number | null;

  @Column({ name: 'cover_url', type: 'text', nullable: true })
  coverUrl: string | null;

  @Column({ name: 'publisher_id', type: 'uuid', nullable: true })
  publisherId: string | null;

  @ManyToOne(() => Publisher, (p) => p.books, { onDelete: 'SET NULL' })
  @JoinColumn({ name: 'publisher_id' })
  publisher: Relation<Publisher> | null;

  @Column({ name: 'page_count', type: 'int', nullable: true })
  pageCount: number | null;

  @Column({ name: 'publish_year', type: 'smallint', nullable: true })
  publishYear: number | null;

  @Column({ type: 'varchar', length: 20, default: 'vi' })
  language: string;

  @Column({
    type: 'enum',
    enum: BookStatus,
    enumName: 'book_status',
    default: BookStatus.Active,
  })
  status: BookStatus;

  @Column({ type: 'int', default: 0 })
  stock: number;

  /** Điểm sao trung bình 0–5, do trigger tính từ review công khai. */
  @Column({
    name: 'rating_avg',
    type: 'numeric',
    precision: 3,
    scale: 2,
    default: 0,
    transformer: numberTransformer,
  })
  ratingAvg: number;

  @Column({ name: 'rating_count', type: 'int', default: 0 })
  ratingCount: number;

  @Column({ name: 'favorite_count', type: 'int', default: 0 })
  favoriteCount: number;

  @Column({ name: 'view_count', type: 'int', default: 0 })
  viewCount: number;

  /** Tăng ở service layer khi đơn chuyển `delivered`. */
  @Column({ name: 'sold_count', type: 'int', default: 0 })
  soldCount: number;

  @DeleteDateColumn({ name: 'deleted_at', type: 'timestamptz' })
  deletedAt: Date | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;

  @OneToMany(() => BookAuthor, (ba) => ba.book)
  bookAuthors: Relation<BookAuthor[]>;

  @OneToMany(() => BookCategory, (bc) => bc.book)
  bookCategories: Relation<BookCategory[]>;

  @OneToMany(() => BookImage, (i) => i.book)
  images: Relation<BookImage[]>;

  @OneToMany(() => Favorite, (f) => f.book)
  favorites: Relation<Favorite[]>;

  @OneToMany(() => Review, (r) => r.book)
  reviews: Relation<Review[]>;
}
