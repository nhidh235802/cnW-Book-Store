import { ApiProperty } from '@nestjs/swagger';

export class AdminNotificationsDto {
  @ApiProperty({ description: 'Yêu cầu trả hàng `requested`' }) returnRequests: number;
  @ApiProperty({ description: 'Khiếu nại `new`' }) complaints: number;
  @ApiProperty({ description: 'Tin liên hệ `new`' }) contactMessages: number;
  @ApiProperty({ description: 'Đánh giá `pending`' }) reviews: number;
  @ApiProperty({ description: 'Đơn `pending_confirmation`' }) orders: number;
  @ApiProperty({ description: 'Tổng 5 số trên' }) total: number;
}
