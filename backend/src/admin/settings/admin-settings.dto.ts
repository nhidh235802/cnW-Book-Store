import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsInt, IsOptional, Max, Min } from 'class-validator';

export class UpdateStoreSettingsDto {
  @ApiPropertyOptional({ minimum: 1, maximum: 60, description: 'Số ngày được yêu cầu trả hàng sau khi giao' })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(60)
  returnWindowDays?: number;

  @ApiPropertyOptional({ minimum: 0, maximum: 1_000_000, description: 'Phí vận chuyển (VND)' })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(1_000_000)
  shippingFee?: number;

  @ApiPropertyOptional({ minimum: 0, maximum: 1000, description: 'Ngưỡng tồn thấp (toàn hệ thống)' })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(1000)
  lowStockThreshold?: number;

  @ApiPropertyOptional({ minimum: 1, maximum: 120, description: 'Thời hạn QR banking (phút)' })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(120)
  bankingQrTtlMinutes?: number;

  @ApiPropertyOptional({ minimum: 1, maximum: 60, description: 'Số ngày nhập lại kho khi khách từ chối nhận hàng' })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(60)
  refusedRestockDays?: number;
}

export class StoreSettingsDto {
  @ApiProperty() return_window_days: number;
  @ApiProperty() shipping_fee: number;
  @ApiProperty() low_stock_threshold: number;
  @ApiProperty() banking_qr_ttl_minutes: number;
  @ApiProperty() refused_restock_days: number;
}
