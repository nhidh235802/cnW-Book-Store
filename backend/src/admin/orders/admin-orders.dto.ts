import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsEnum,
  IsIn,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
} from 'class-validator';
import { PageQueryDto } from '../../common/dto/page.dto';
import { OrderStatus, PaymentMethod, PaymentStatus } from '../../entities';

const DATE_RULE = /^\d{4}-\d{2}-\d{2}$/;

export class AdminOrderQueryDto extends PageQueryDto {
  @ApiPropertyOptional({ enum: OrderStatus })
  @IsOptional()
  @IsEnum(OrderStatus)
  status?: OrderStatus;

  @ApiPropertyOptional({ enum: PaymentMethod })
  @IsOptional()
  @IsEnum(PaymentMethod)
  paymentMethod?: PaymentMethod;

  @ApiPropertyOptional({ description: 'Tìm theo mã đơn, tên/SĐT người nhận, tên tài khoản, email khách' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  q?: string;

  @ApiPropertyOptional({ example: '2026-11-01', description: 'Từ ngày (giờ VN), YYYY-MM-DD' })
  @IsOptional()
  @Matches(DATE_RULE, { message: 'from phải dạng YYYY-MM-DD' })
  from?: string;

  @ApiPropertyOptional({ example: '2026-11-12', description: 'Đến hết ngày (giờ VN), YYYY-MM-DD' })
  @IsOptional()
  @Matches(DATE_RULE, { message: 'to phải dạng YYYY-MM-DD' })
  to?: string;

  @ApiPropertyOptional({ example: 'created_desc', description: 'Tên: created, total' })
  @IsOptional()
  @Matches(/^[a-z_]+_(asc|desc)$/, { message: 'sort phải dạng <tên>_<asc|desc>' })
  sort?: string;
}

/** Các trạng thái admin được phép chuyển tới (bảng 3.1 dbV2.md). */
export const ADMIN_TARGET_STATUSES = [
  OrderStatus.Confirmed,
  OrderStatus.Shipping,
  OrderStatus.Delivered,
  OrderStatus.DeliveryRefused,
  OrderStatus.Completed,
] as const;

export class UpdateOrderStatusDto {
  @ApiProperty({
    enum: ADMIN_TARGET_STATUSES,
    description:
      'Luồng hợp lệ: pending_confirmation→confirmed, confirmed→shipping, shipping→delivered|delivery_refused, delivered→completed. `cancelled`/`returned` do hệ thống hoặc luồng duyệt trả hàng xử lý.',
  })
  @IsIn(ADMIN_TARGET_STATUSES)
  status: (typeof ADMIN_TARGET_STATUSES)[number];

  @ApiPropertyOptional({ description: 'Ghi vào order_status_history và email cho khách' })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  note?: string;
}

// ---------- Response DTOs ----------

class OrderCustomerDto {
  @ApiProperty({ format: 'uuid', nullable: true, description: 'null = đơn guest' })
  userId: string | null;

  @ApiProperty({ nullable: true }) fullName: string | null;
  @ApiProperty({ description: 'Email tài khoản hoặc guest_email' }) email: string;
}

export class AdminOrderRowDto {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty({ example: 'DH261112000001' }) code: string;
  @ApiProperty({ enum: OrderStatus }) status: OrderStatus;
  @ApiProperty({ enum: PaymentMethod }) paymentMethod: PaymentMethod;
  @ApiProperty({ enum: PaymentStatus }) paymentStatus: PaymentStatus;
  @ApiProperty({ type: OrderCustomerDto }) customer: OrderCustomerDto;
  @ApiProperty() recipientName: string;
  @ApiProperty({ description: 'Tổng số lượng cuốn (không phải số đầu sách)' }) itemCount: number;
  @ApiProperty() totalAmount: number;
  @ApiProperty() createdAt: Date;
}

class OrderItemViewDto {
  @ApiProperty({ format: 'uuid' }) bookId: string;
  @ApiProperty({ description: 'Tên sách tại thời điểm đặt (snapshot)' }) title: string;
  @ApiProperty({ nullable: true }) coverUrl: string | null;
  @ApiProperty({ description: 'Giá tại thời điểm đặt (snapshot)' }) unitPrice: number;
  @ApiProperty() quantity: number;
  @ApiProperty() lineTotal: number;
}

export class AdminOrderDetailDto extends AdminOrderRowDto {
  @ApiProperty({ type: [OrderItemViewDto] }) items: OrderItemViewDto[];
  @ApiProperty() recipientPhone: string;
  @ApiProperty() shipAddressLine: string;
  @ApiProperty({ nullable: true }) note: string | null;
  @ApiProperty() subtotal: number;
  @ApiProperty() discountAmount: number;
  @ApiProperty() shippingFee: number;
  @ApiProperty({ nullable: true }) couponCode: string | null;
  @ApiProperty({
    type: 'object',
    additionalProperties: true,
    nullable: true,
    description: 'payments của đơn: { method, amount, status, transferRef, expiresAt, paidAt… }',
  })
  payment: Record<string, unknown> | null;

  @ApiProperty({
    type: 'object',
    additionalProperties: true,
    nullable: true,
    description: 'Yêu cầu trả hàng (nếu có): { id, status, refundAmount, createdAt }',
  })
  returnRequest: Record<string, unknown> | null;

  @ApiProperty({ nullable: true }) paidAt: Date | null;
  @ApiProperty({ nullable: true }) confirmedAt: Date | null;
  @ApiProperty({ nullable: true }) shippedAt: Date | null;
  @ApiProperty({ nullable: true }) refusedAt: Date | null;
  @ApiProperty({ nullable: true }) deliveredAt: Date | null;
  @ApiProperty({ nullable: true }) completedAt: Date | null;
  @ApiProperty({ nullable: true }) cancelledAt: Date | null;
  @ApiProperty({ nullable: true }) returnedAt: Date | null;
}

export class OrderStatusCountsDto {
  @ApiProperty({
    type: 'object',
    additionalProperties: { type: 'integer' },
    example: { pending_payment: 1, pending_confirmation: 3, confirmed: 2 },
    description: 'Đủ 9 trạng thái, kể cả trạng thái có 0 đơn',
  })
  counts: Record<string, number>;

  @ApiProperty() total: number;
}

export class OrderHistoryRowDto {
  @ApiProperty() id: string;
  @ApiProperty({ enum: OrderStatus, nullable: true }) fromStatus: OrderStatus | null;
  @ApiProperty({ enum: OrderStatus }) toStatus: OrderStatus;
  @ApiProperty({ example: 'admin' }) actorType: string;
  @ApiProperty({ format: 'uuid', nullable: true }) actorId: string | null;
  @ApiProperty({ nullable: true, description: 'Họ tên người thao tác (null nếu hệ thống)' })
  actorName: string | null;

  @ApiProperty({ nullable: true }) note: string | null;
  @ApiProperty() createdAt: Date;
}
