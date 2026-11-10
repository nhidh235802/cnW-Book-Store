import { Transform, Type } from 'class-transformer';
import {
  ApiProperty,
  ApiPropertyOptional,
  PartialType,
  PickType,
} from '@nestjs/swagger';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsEnum,
  IsInt,
  IsObject,
  IsString,
  IsUUID,
  Length,
  Max,
  Min,
  ValidateIf,
  ValidateNested,
} from 'class-validator';
import { PaymentMethod } from '../entities';
import { BookCardDto } from '../catalog/dto/catalog-response.dto';

export class AddItemDto {
  @ApiProperty({ format: 'uuid' })
  @Transform(({ value }) =>
    typeof value === 'string' ? value.toLowerCase() : value,
  )
  @IsUUID()
  bookId: string;
  @ApiProperty({ minimum: 1 })
  @IsInt()
  @Min(1)
  @Max(2147483647)
  quantity: number;
  @ApiPropertyOptional()
  @ValidateIf((_, v) => v !== undefined)
  @IsBoolean()
  selected?: boolean;
}
export class UpdateItemDto extends PartialType(
  PickType(AddItemDto, ['quantity', 'selected'] as const),
  { skipNullProperties: false },
) {}
export class MergeDto {
  @ApiPropertyOptional({ type: [AddItemDto] })
  @ValidateIf((_, v) => v !== undefined)
  @IsArray()
  @IsObject({ each: true })
  @ArrayMinSize(1)
  @ArrayMaxSize(500)
  @ValidateNested({ each: true })
  @Type(() => AddItemDto)
  items?: AddItemDto[];
}
export class PromoDto {
  @ApiProperty() @IsString() @Length(1, 30) code: string;
  @ApiProperty({ enum: PaymentMethod })
  @IsEnum(PaymentMethod)
  paymentMethod: PaymentMethod;
}
export class CartBookDto extends PickType(BookCardDto, [
  'id',
  'slug',
  'title',
  'coverUrl',
  'price',
  'salePrice',
  'stock',
] as const) {}
export class LineDto {
  @ApiProperty() id: string;
  @ApiProperty({ type: CartBookDto }) book: CartBookDto;
  @ApiProperty() quantity: number;
  @ApiProperty() selected: boolean;
  @ApiPropertyOptional({
    enum: [
      'price_changed',
      'out_of_stock',
      'insufficient_stock',
      'unavailable',
    ],
  })
  warning?: string;
}
export class CartViewDto {
  @ApiProperty({ type: [LineDto] }) items: LineDto[];
  @ApiProperty() selectedSubtotal: number;
  @ApiPropertyOptional() cartToken?: string;
}
export class AdjustmentDto {
  @ApiProperty() bookId: string;
  @ApiProperty() requested: number;
  @ApiProperty() accepted: number;
}
export class MergeViewDto extends CartViewDto {
  @ApiProperty({ type: [AdjustmentDto] }) adjustments: AdjustmentDto[];
}
export class PromoViewDto {
  @ApiProperty() code: string;
  @ApiProperty() discountAmount: number;
  @ApiProperty() newTotal: number;
}
