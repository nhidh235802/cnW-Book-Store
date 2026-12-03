import { ApiProperty } from '@nestjs/swagger';
import { OrderView } from '../checkout/checkout.views';
import {
  ComplaintStatus,
  ComplaintType,
  ContentStatus,
  PaymentMethod,
  ReturnStatus,
} from '../entities';

export class AddressView {
  @ApiProperty() id: string;
  @ApiProperty() userId: string;
  @ApiProperty({ type: String, nullable: true }) label: string | null;
  @ApiProperty() recipientName: string;
  @ApiProperty() phone: string;
  @ApiProperty() addressLine: string;
  @ApiProperty() isDefault: boolean;
  @ApiProperty() createdAt: Date;
  @ApiProperty() updatedAt: Date;
}
export class BankView {
  @ApiProperty() id: string;
  @ApiProperty() userId: string;
  @ApiProperty() bankName: string;
  @ApiProperty() accountNumber: string;
  @ApiProperty() accountName: string;
  @ApiProperty() isDefault: boolean;
  @ApiProperty() createdAt: Date;
  @ApiProperty() updatedAt: Date;
}
class ReturnSummaryView {
  @ApiProperty() id: string;
  @ApiProperty({ enum: ReturnStatus }) status: ReturnStatus;
  @ApiProperty({ type: Number, nullable: true }) refundAmount: number | null;
}
class TimelineView {
  @ApiProperty() status: string;
  @ApiProperty() at: Date;
}
export class MemberOrderView extends OrderView {
  @ApiProperty() createdAt: Date;
  @ApiProperty({ type: String, nullable: true }) note: string | null;
  @ApiProperty({ type: Date, nullable: true }) deliveredAt: Date | null;
  @ApiProperty({ type: Date, nullable: true }) completedAt: Date | null;
  @ApiProperty({ type: Date, nullable: true }) returnDeadline: Date | null;
  @ApiProperty() canRequestReturn: boolean;
  @ApiProperty() canComplete: boolean;
  @ApiProperty() needsRefundForm: boolean;
  @ApiProperty({ type: ReturnSummaryView, nullable: true })
  returnRequest: ReturnSummaryView | null;
}
export class MemberOrderDetailView extends MemberOrderView {
  @ApiProperty({ type: [TimelineView] }) timeline: TimelineView[];
}
export class FavoriteStateView {
  @ApiProperty() favoriteCount: number;
  @ApiProperty() bookId: string;
  @ApiProperty() isFavorited: boolean;
}
class FavoriteBookView {
  @ApiProperty() id: string;
  @ApiProperty() slug: string;
  @ApiProperty() title: string;
  @ApiProperty({ type: String, nullable: true }) coverUrl: string | null;
  @ApiProperty() price: number;
  @ApiProperty({ type: Number, nullable: true }) salePrice: number | null;
  @ApiProperty() stock: number;
  @ApiProperty() ratingAvg: number;
  @ApiProperty() ratingCount: number;
  @ApiProperty() favoriteCount: number;
  @ApiProperty() isFavorited: boolean;
}
export class FavoriteView {
  @ApiProperty() bookId: string;
  @ApiProperty() createdAt: Date;
  @ApiProperty({ type: FavoriteBookView }) book: FavoriteBookView;
}
export class MemberReviewView {
  @ApiProperty() id: string;
  @ApiProperty() bookId: string;
  @ApiProperty({ type: String, nullable: true }) bookTitle: string | null;
  @ApiProperty({
    type: String,
    nullable: true,
    description: 'null khi sách không còn bán (không có trang để mở)',
  })
  bookSlug: string | null;
  @ApiProperty() rating: number;
  @ApiProperty({ type: String, nullable: true }) title: string | null;
  @ApiProperty({ type: String, nullable: true }) content: string | null;
  @ApiProperty({ type: [String] }) imageUrls: string[];
  @ApiProperty() isVerifiedPurchase: boolean;
  @ApiProperty({ enum: ContentStatus }) status: ContentStatus;
  @ApiProperty({ type: String, nullable: true }) rejectReason: string | null;
  @ApiProperty() createdAt: Date;
}
export class MemberComplaintView {
  @ApiProperty() id: string;
  @ApiProperty() code: string;
  @ApiProperty({ type: String, nullable: true }) orderId: string | null;
  @ApiProperty({ type: String, nullable: true }) orderCode: string | null;
  @ApiProperty({ enum: ComplaintType }) type: ComplaintType;
  @ApiProperty() subject: string;
  @ApiProperty({ enum: ComplaintStatus }) status: ComplaintStatus;
  @ApiProperty() createdAt: Date;
}
export class MemberComplaintDetailView extends MemberComplaintView {
  @ApiProperty() content: string;
  @ApiProperty({
    type: [String],
    description: 'Signed URLs, hạn 30 phút; tải lại chi tiết để làm mới',
  })
  imageUrls: string[];
  @ApiProperty({ type: String, nullable: true }) resolutionNote: string | null;
  @ApiProperty({ type: Date, nullable: true }) resolvedAt: Date | null;
}
export class MemberReturnView {
  @ApiProperty() id: string;
  @ApiProperty() orderId: string;
  @ApiProperty() orderCode: string;
  @ApiProperty({ enum: ReturnStatus }) status: ReturnStatus;
  @ApiProperty() reason: string;
  @ApiProperty({ type: Number, nullable: true }) refundAmount: number | null;
  @ApiProperty({ type: String, nullable: true }) adminNote: string | null;
  @ApiProperty() createdAt: Date;
  @ApiProperty({ type: Date, nullable: true }) reviewedAt: Date | null;
  @ApiProperty({ type: Date, nullable: true }) refundTransferredAt: Date | null;
}
export class MemberReturnDetailView extends MemberReturnView {
  @ApiProperty({ type: [String], description: 'Signed URLs, hạn 30 phút' })
  imageUrls: string[];
  @ApiProperty() sealConfirmed: boolean;
  @ApiProperty({ type: String, nullable: true }) bankName: string | null;
  @ApiProperty({ type: String, nullable: true }) bankAccountNumber:
    string | null;
  @ApiProperty({ type: String, nullable: true }) bankAccountName: string | null;
}
export class TransactionView {
  @ApiProperty() id: string;
  @ApiProperty({ enum: ['payment', 'refund'] }) kind: string;
  @ApiProperty() orderId: string;
  @ApiProperty() orderCode: string;
  @ApiProperty() amount: number;
  @ApiProperty() status: string;
  @ApiProperty({ enum: PaymentMethod, nullable: true })
  method: PaymentMethod | null;
  @ApiProperty() at: Date;
}
