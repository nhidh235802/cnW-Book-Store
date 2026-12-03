import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, Matches, Max, Min } from 'class-validator';

const DATE_RULE = /^\d{4}-\d{2}-\d{2}$/;

export class ReportRangeQueryDto {
  @ApiPropertyOptional({ example: '2026-10-13', description: 'Từ ngày (giờ VN), YYYY-MM-DD. Mặc định 30 ngày gần nhất.' })
  @IsOptional()
  @Matches(DATE_RULE, { message: 'from phải dạng YYYY-MM-DD' })
  from?: string;

  @ApiPropertyOptional({ example: '2026-11-12', description: 'Đến hết ngày (giờ VN), YYYY-MM-DD' })
  @IsOptional()
  @Matches(DATE_RULE, { message: 'to phải dạng YYYY-MM-DD' })
  to?: string;

  @ApiPropertyOptional({ enum: ['day', 'week', 'month'], default: 'day' })
  @IsOptional()
  @IsIn(['day', 'week', 'month'])
  groupBy?: 'day' | 'week' | 'month';
}

export class BestSellersQueryDto extends ReportRangeQueryDto {
  @ApiPropertyOptional({ default: 10, minimum: 1, maximum: 50 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(50)
  limit?: number;
}

export const EXPORT_REPORTS = [
  'revenue',
  'orders-over-time',
  'orders-by-status',
  'best-sellers',
  'coupons',
] as const;

export class ExportReportQueryDto extends BestSellersQueryDto {
  @ApiProperty({ enum: EXPORT_REPORTS })
  @IsIn(EXPORT_REPORTS)
  report: (typeof EXPORT_REPORTS)[number];
}

// ---------- Response DTOs ----------

export class ReportSummaryDto {
  @ApiProperty({ description: 'Σ total_amount đơn completed có completed_at trong range' })
  totalRevenue: number;

  @ApiProperty() completedOrders: number;
  @ApiProperty({ description: 'Đơn tạo trong range (mọi trạng thái)' }) totalOrders: number;
  @ApiProperty({ description: 'totalRevenue / completedOrders, 0 nếu chia 0' }) averageOrderValue: number;
  @ApiProperty({ description: 'Users role=user tạo trong range, đã xác thực email, chưa xóa' }) newCustomers: number;

  @ApiProperty({
    nullable: true,
    description: 'cancelled banking / tổng đơn banking tạo trong range (%), null nếu mẫu = 0',
  })
  bankingExpiredRate: number | null;

  @ApiProperty({ description: 'Σ refund_amount của return_requests đang approved (chờ khách điền STK)' })
  pendingRefundAmount: number;
}

export class RevenuePointDto {
  @ApiProperty({ example: '2026-11-12' }) period: string;
  @ApiProperty() revenue: number;
  @ApiProperty() orderCount: number;
}

export class OrdersOverTimePointDto {
  @ApiProperty({ example: '2026-11-12' }) period: string;
  @ApiProperty() orderCount: number;
}

export class OrdersByStatusDto {
  @ApiProperty({
    type: 'object',
    additionalProperties: { type: 'integer' },
    description: 'Đủ 9 trạng thái, kể cả 0 đơn (đơn tạo trong range)',
  })
  counts: Record<string, number>;
}

export class BestSellerRowDto {
  @ApiProperty({ format: 'uuid' }) bookId: string;
  @ApiProperty() title: string;
  @ApiProperty({ nullable: true }) slug: string | null;
  @ApiProperty({ nullable: true }) coverUrl: string | null;
  @ApiProperty() quantitySold: number;
  @ApiProperty() revenue: number;
}

export class CouponReportRowDto {
  @ApiProperty() code: string;
  @ApiProperty({ nullable: true }) description: string | null;
  @ApiProperty() discountType: string;
  @ApiProperty() usedCount: number;
  @ApiProperty() totalDiscount: number;
}
