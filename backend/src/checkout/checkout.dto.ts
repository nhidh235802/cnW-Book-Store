import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type, Transform } from 'class-transformer';
import {
  IsArray,
  ArrayMinSize,
  ArrayMaxSize,
  IsObject,
  ValidateNested,
  IsUUID,
  IsInt,
  Min,
  Max,
  IsString,
  Length,
  IsEmail,
  IsDefined,
  IsEnum,
  ValidateIf,
  MaxLength,
} from 'class-validator';
import { PaymentMethod } from '../entities';
const optional = () => ValidateIf((_, value) => value !== undefined);
const trim = () =>
  Transform(({ value }) => (typeof value === 'string' ? value.trim() : value));
export class CheckoutLine {
  @ApiProperty() @IsUUID() bookId: string;
  @ApiProperty() @IsInt() @Min(1) @Max(2147483647) quantity: number;
}
export class MethodDto {
  @ApiProperty({ enum: PaymentMethod })
  @IsEnum(PaymentMethod)
  method: PaymentMethod;
}
export class QuoteDto {
  @ApiProperty({ type: MethodDto })
  @IsDefined()
  @IsObject()
  @ValidateNested()
  @Type(() => MethodDto)
  payment: MethodDto;
  @ApiPropertyOptional({ type: [CheckoutLine] })
  @optional()
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(500)
  @IsObject({ each: true })
  @ValidateNested({ each: true })
  @Type(() => CheckoutLine)
  items?: CheckoutLine[];
  @ApiPropertyOptional() @optional() @trim() @Length(1, 30) couponCode?: string;
}
export class ContactDto {
  @ApiProperty() @trim() @IsEmail() @MaxLength(254) email: string;
  @ApiProperty() @trim() @Length(1, 15) phone: string;
}
export class ShippingDto {
  @ApiProperty() @trim() @Length(1, 100) recipientName: string;
  @ApiProperty() @trim() @Length(1, 500) addressLine: string;
}
export class PlaceDto extends QuoteDto {
  @ApiProperty() @IsUUID('4') idempotencyKey: string;
  @ApiProperty({ description: 'Tổng VND đã xác nhận từ quote' })
  @IsInt()
  @Min(1)
  @Max(Number.MAX_SAFE_INTEGER)
  expectedTotal: number;
  @ApiPropertyOptional() @optional() @IsUUID() addressId?: string;
  @ApiPropertyOptional({ type: ContactDto })
  @optional()
  @IsObject()
  @ValidateNested()
  @Type(() => ContactDto)
  contact?: ContactDto;
  @ApiPropertyOptional({ type: ShippingDto })
  @optional()
  @IsObject()
  @ValidateNested()
  @Type(() => ShippingDto)
  shippingAddress?: ShippingDto;
  @ApiPropertyOptional() @optional() @IsString() @MaxLength(500) note?: string;
}
export class TrackDto {
  @ApiProperty() @trim() @Length(1, 20) orderNumber: string;
  @ApiProperty() @trim() @IsEmail() @MaxLength(254) email: string;
}
export class ConfirmationQueryDto {
  @ApiPropertyOptional() @optional() @IsString() @MaxLength(256) token?: string;
}
