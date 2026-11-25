import { ApiProperty } from '@nestjs/swagger';

/** Khớp `SystemSettings` trong FE_BE_CONTRACT.md (key lấy nguyên từ bảng system_settings). */
export class SettingsDto {
  @ApiProperty({ example: 7, description: 'Số ngày được trả hàng / tự hoàn tất đơn' })
  return_window_days: number;

  @ApiProperty({ example: 30000, description: 'Phí ship cố định (VND)' })
  shipping_fee: number;

  @ApiProperty({ example: 5, description: 'Ngưỡng cảnh báo sắp hết hàng' })
  low_stock_threshold: number;

  @ApiProperty({ example: 10, description: 'Thời hạn QR banking (phút)' })
  banking_qr_ttl_minutes: number;

  @ApiProperty({ example: 7, description: 'Số ngày từ không nhận hàng đến khi tự hoàn kho' })
  refused_restock_days: number;
}
