import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsBoolean,
  IsEnum,
  IsIn,
  IsInt,
  IsISO8601,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  Min,
  MinLength,
  ValidateIf,
} from 'class-validator';
import { PageQueryDto } from '../../common/dto/page.dto';
import { DiscountType, PaymentMethod } from '../../entities';

export const COUPON_STATES = ['active', 'scheduled', 'expired', 'disabled'] as const;
export type CouponState = (typeof COUPON_STATES)[number];

export class AdminCouponQueryDto extends PageQueryDto {
  @ApiPropertyOptional({ description: 'Tìm theo mã coupon' })
  @IsOptional()
  @IsString()
  @MaxLength(30)
  q?: string;

  @ApiPropertyOptional({ enum: COUPON_STATES })
  @IsOptional()
  @IsIn(COUPON_STATES)
  state?: CouponState;

  @ApiPropertyOptional({ enum: DiscountType })
  @IsOptional()
  @IsEnum(DiscountType)
  discountType?: DiscountType;

  @ApiPropertyOptional({ example: 'created_desc', description: 'Tên: created, starts, ends, used' })
  @IsOptional()
  @Matches(/^[a-z_]+_(asc|desc)$/, { message: 'sort phải dạng <tên>_<asc|desc>' })
  sort?: string;
}

export class SaveCouponDto {
  @ApiProperty({ minLength: 3, maxLength: 30, example: 'SALE50' })
  @Transform(({ value }) => (typeof value === 'string' ? value.toUpperCase() : value))
  @Matches(/^[A-Z0-9_-]+$/, { message: 'code chỉ gồm chữ hoa, số, gạch ngang/gạch dưới' })
  @MinLength(3)
  @MaxLength(30)
  code: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  description?: string | null;

  @ApiProperty({ enum: DiscountType })
  @IsEnum(DiscountType)
  discountType: DiscountType;

  @ApiProperty({ description: 'percent: 1-100; fixed: số tiền VND ≥1' })
  @IsInt()
  @Min(1)
  discountValue: number;

  @ApiPropertyOptional({ description: 'Chỉ dùng với discountType=percent' })
  @ValidateIf((o) => o.discountType === DiscountType.Percent)
  @IsOptional()
  @IsInt()
  @Min(1)
  maxDiscount?: number | null;

  @ApiPropertyOptional({ default: 0 })
  @IsOptional()
  @IsInt()
  @Min(0)
  minOrderAmount?: number;

  @ApiPropertyOptional({ enum: PaymentMethod, nullable: true, description: 'null = mọi phương thức' })
  @IsOptional()
  @IsEnum(PaymentMethod)
  paymentMethod?: PaymentMethod | null;

  @ApiProperty({ type: String, format: 'date-time' })
  @IsISO8601()
  startsAt: string;

  @ApiProperty({ type: String, format: 'date-time' })
  @IsISO8601()
  endsAt: string;

  @ApiPropertyOptional({ nullable: true, description: 'null = không giới hạn' })
  @IsOptional()
  @IsInt()
  @Min(1)
  usageLimit?: number | null;

  @ApiPropertyOptional({ default: 1, minimum: 1 })
  @IsOptional()
  @IsInt()
  @Min(1)
  perUserLimit?: number;

  @ApiPropertyOptional({ default: true })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

export class UpdateCouponStatusDto {
  @ApiProperty()
  @IsBoolean()
  isActive: boolean;
}

// ---------- Response DTOs ----------

export class AdminCouponRowDto {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty() code: string;
  @ApiProperty({ nullable: true }) description: string | null;
  @ApiProperty({ enum: DiscountType }) discountType: DiscountType;
  @ApiProperty() discountValue: number;
  @ApiProperty({ nullable: true }) maxDiscount: number | null;
  @ApiProperty() minOrderAmount: number;
  @ApiProperty({ enum: PaymentMethod, nullable: true }) paymentMethod: PaymentMethod | null;
  @ApiProperty() startsAt: Date;
  @ApiProperty() endsAt: Date;
  @ApiProperty({ nullable: true }) usageLimit: number | null;
  @ApiProperty() perUserLimit: number;
  @ApiProperty() usedCount: number;
  @ApiProperty() isActive: boolean;
  @ApiProperty({ enum: COUPON_STATES, description: 'Trạng thái dẫn xuất, không lưu DB' })
  state: CouponState;

  @ApiProperty() createdAt: Date;
  @ApiProperty() updatedAt: Date;
}

export class CouponStatsDto {
  @ApiProperty() total: number;
  @ApiProperty() active: number;
  @ApiProperty() scheduled: number;
  @ApiProperty() expired: number;
  @ApiProperty() disabled: number;
}
