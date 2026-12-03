import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsString, MaxLength, ValidateIf } from 'class-validator';

const OUTCOMES = ['success', 'fail'] as const;

export class RetryPaymentDto {
  @ApiPropertyOptional({
    description: 'Đơn Guest: trackingToken nhận lúc đặt hàng',
  })
  @ValidateIf((_, value) => value !== undefined)
  @IsString()
  @MaxLength(256)
  token?: string;
}

export class SimulatePaymentDto extends RetryPaymentDto {
  @ApiProperty({ enum: OUTCOMES })
  @IsIn(OUTCOMES)
  outcome: (typeof OUTCOMES)[number];
}
