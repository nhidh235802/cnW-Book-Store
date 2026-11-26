import { Address } from './address.entity';
import { AuditLog } from './audit-log.entity';
import { Author } from './author.entity';
import { BookAuthor } from './book-author.entity';
import { BookCategory } from './book-category.entity';
import { BookImage } from './book-image.entity';
import { Book } from './book.entity';
import { CartItem } from './cart-item.entity';
import { BlogPost } from './blog-post.entity';
import { Cart } from './cart.entity';
import { Category } from './category.entity';
import { Complaint } from './complaint.entity';
import { ContactMessage } from './contact-message.entity';
import { CouponUsage } from './coupon-usage.entity';
import { Coupon } from './coupon.entity';
import { Favorite } from './favorite.entity';
import { OrderItem } from './order-item.entity';
import { OrderStatusHistory } from './order-status-history.entity';
import { Order } from './order.entity';
import { NewsletterSubscriber } from './newsletter-subscriber.entity';
import { PaymentWebhookEvent } from './payment-webhook-event.entity';
import { Payment } from './payment.entity';
import { Publisher } from './publisher.entity';
import { ReturnRequest } from './return-request.entity';
import { Review } from './review.entity';
import { SavedArticle } from './saved-article.entity';
import { StaticPage } from './static-page.entity';
import { StockImportItem } from './stock-import-item.entity';
import { StockImport } from './stock-import.entity';
import { StockMovement } from './stock-movement.entity';
import { SystemSetting } from './system-setting.entity';
import { UserBankAccount } from './user-bank-account.entity';
import { User } from './user.entity';

export * from './enums';
export {
  Address,
  AuditLog,
  Author,
  BlogPost,
  Book,
  BookAuthor,
  BookCategory,
  BookImage,
  Cart,
  CartItem,
  Category,
  Complaint,
  ContactMessage,
  Coupon,
  CouponUsage,
  Favorite,
  Order,
  OrderItem,
  OrderStatusHistory,
  NewsletterSubscriber,
  Payment,
  PaymentWebhookEvent,
  Publisher,
  ReturnRequest,
  Review,
  SavedArticle,
  StockImport,
  StockImportItem,
  StockMovement,
  StaticPage,
  SystemSetting,
  User,
  UserBankAccount,
};

/** Dùng cho TypeOrmModule.forRoot({ entities }). */
export const ALL_ENTITIES = [
  Address,
  AuditLog,
  Author,
  BlogPost,
  Book,
  BookAuthor,
  BookCategory,
  BookImage,
  Cart,
  CartItem,
  Category,
  Complaint,
  ContactMessage,
  Coupon,
  CouponUsage,
  Favorite,
  Order,
  OrderItem,
  OrderStatusHistory,
  NewsletterSubscriber,
  Payment,
  PaymentWebhookEvent,
  Publisher,
  ReturnRequest,
  Review,
  SavedArticle,
  StockImport,
  StockImportItem,
  StockMovement,
  StaticPage,
  SystemSetting,
  User,
  UserBankAccount,
];
