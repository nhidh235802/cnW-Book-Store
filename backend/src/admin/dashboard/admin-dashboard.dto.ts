import { ApiProperty, ApiPropertyOptional, IntersectionType } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, Matches, Max, Min } from 'class-validator';

const DATE_RULE = /^\d{4}-\d{2}-\d{2}$/;

export class DashboardRangeQueryDto {
  @ApiPropertyOptional({ example: '2026-10-13', description: 'Từ ngày (giờ VN), YYYY-MM-DD. Mặc định 30 ngày.' })
  @IsOptional()
  @Matches(DATE_RULE, { message: 'from phải dạng YYYY-MM-DD' })
  from?: string;

  @ApiPropertyOptional({ example: '2026-11-12', description: 'Đến hết ngày (giờ VN), YYYY-MM-DD' })
  @IsOptional()
  @Matches(DATE_RULE, { message: 'to phải dạng YYYY-MM-DD' })
  to?: string;
}

export class DashboardLimitQueryDto {
  @ApiPropertyOptional({ default: 5, minimum: 1, maximum: 20 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(20)
  limit?: number;
}

export class DashboardTopSellingQueryDto extends IntersectionType(DashboardRangeQueryDto, DashboardLimitQueryDto) {}

// ---------- Response DTOs ----------

class KpiDto {
  @ApiProperty() value: number;
  @ApiProperty({ nullable: true, description: '% so với kỳ liền trước cùng độ dài, null nếu kỳ trước = 0' })
  changePct: number | null;
}

export class DashboardSummaryDto {
  @ApiProperty({ type: KpiDto }) revenue: KpiDto;
  @ApiProperty({ type: KpiDto }) orders: KpiDto;
  @ApiProperty({ type: KpiDto }) newCustomers: KpiDto;
  @ApiProperty({ type: KpiDto }) booksSold: KpiDto;
}

export class RecentOrderRowDto {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty() code: string;
  @ApiProperty() status: string;
  @ApiProperty() recipientName: string;
  @ApiProperty() totalAmount: number;
  @ApiProperty() createdAt: Date;
}

export class LowStockRowDto {
  @ApiProperty({ format: 'uuid' }) bookId: string;
  @ApiProperty() title: string;
  @ApiProperty() slug: string;
  @ApiProperty({ nullable: true }) coverUrl: string | null;
  @ApiProperty() stock: number;
  @ApiProperty() threshold: number;
}
