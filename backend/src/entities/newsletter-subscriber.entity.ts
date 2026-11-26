import { Column, CreateDateColumn, Entity, Index, PrimaryGeneratedColumn, UpdateDateColumn } from 'typeorm';
import { NewsletterStatus } from './enums';

@Entity('newsletter_subscribers')
@Index('idx_newsletter_subscribers_active', ['email'], { where: "status = 'active'" })
export class NewsletterSubscriber {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'citext', unique: true })
  email: string;

  @Column({ type: 'enum', enum: NewsletterStatus, enumName: 'newsletter_status', default: NewsletterStatus.Active })
  status: NewsletterStatus;

  /** Chỉ lưu hash; token gốc chỉ trả cho client lúc đăng ký để gọi API hủy. */
  @Column({ name: 'unsubscribe_token_hash', type: 'text', unique: true, select: false })
  unsubscribeTokenHash: string;

  @Column({ name: 'subscribed_at', type: 'timestamptz', default: () => 'now()' })
  subscribedAt: Date;

  @Column({ name: 'unsubscribed_at', type: 'timestamptz', nullable: true })
  unsubscribedAt: Date | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
}
