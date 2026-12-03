import { Transform } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import {
  ArrayMaxSize,
  ArrayMinSize,
  ArrayUnique,
  Equals,
  IsArray,
  IsBoolean,
  IsDateString,
  IsEnum,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Matches,
  Max,
  Min,
  ValidateIf,
} from 'class-validator';
import { PageQueryDto } from '../common/dto/page.dto';
import {
  ComplaintStatus,
  ComplaintType,
  ContentStatus,
  OrderStatus,
  PaymentMethod,
  ReturnStatus,
} from '../entities';

const trim = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;
export class MemberIdDto {
  @ApiProperty({ format: 'uuid' }) @IsUUID() id: string;
}
export class BookIdDto {
  @ApiProperty({ format: 'uuid' }) @IsUUID() bookId: string;
}
export class OrderNumberDto {
  @ApiProperty() @IsString() @Matches(/^DH\d{12}$/) orderNumber: string;
}
export class ProfileUpdateDto {
  @ApiPropertyOptional()
  @ValidateIf((_, v) => v !== undefined)
  @Transform(trim)
  @IsString()
  @Length(1, 100)
  fullName?: string;
  @ApiPropertyOptional({ nullable: true, type: String })
  @IsOptional()
  @IsString()
  @Matches(/^\+?[0-9]{8,15}$/)
  @Length(8, 15)
  phone?: string | null;
  @ApiPropertyOptional({ nullable: true, type: String })
  @IsOptional()
  @IsString()
  @Length(1, 2048)
  avatarUrl?: string | null;
  @ApiPropertyOptional({ nullable: true, type: String, format: 'date' })
  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  @IsDateString({ strict: true })
  birthDate?: string | null;
}
export class AddressCreateDto {
  @ApiPropertyOptional({ nullable: true, type: String })
  @IsOptional()
  @Transform(trim)
  @IsString()
  @Length(1, 30)
  label?: string | null;
  @ApiProperty()
  @Transform(trim)
  @IsString()
  @Length(1, 100)
  recipientName: string;
  @ApiProperty()
  @IsString()
  @Matches(/^\+?[0-9]{8,15}$/)
  @Length(8, 15)
  phone: string;
  @ApiProperty()
  @Transform(trim)
  @IsString()
  @Length(1, 500)
  addressLine: string;
  @ApiPropertyOptional()
  @ValidateIf((_, v) => v !== undefined)
  @IsBoolean()
  isDefault?: boolean;
}
export class AddressUpdateDto extends PartialType(AddressCreateDto, {
  skipNullProperties: false,
}) {}
export class BankCreateDto {
  @ApiProperty() @Transform(trim) @IsString() @Length(1, 100) bankName: string;
  @ApiProperty()
  @Transform(trim)
  @IsString()
  @Length(1, 30)
  @Matches(/^[a-zA-Z0-9]+$/)
  accountNumber: string;
  @ApiProperty()
  @Transform(trim)
  @IsString()
  @Length(1, 100)
  accountName: string;
  @ApiPropertyOptional()
  @ValidateIf((_, v) => v !== undefined)
  @IsBoolean()
  isDefault?: boolean;
}
export class BankUpdateDto extends PartialType(BankCreateDto, {
  skipNullProperties: false,
}) {}
export class MemberPageDto extends PageQueryDto {
  @ApiPropertyOptional({
    enum: ['created_desc', 'created_asc'],
    default: 'created_desc',
  })
  @IsOptional()
  @IsIn(['created_desc', 'created_asc'])
  sort: string = 'created_desc';
}
export class MemberOrdersQueryDto extends MemberPageDto {
  @ApiPropertyOptional({ enum: OrderStatus })
  @IsOptional()
  @IsEnum(OrderStatus)
  status?: OrderStatus;
  @ApiPropertyOptional({ enum: PaymentMethod })
  @IsOptional()
  @IsEnum(PaymentMethod)
  paymentMethod?: PaymentMethod;
}
export class MemberReviewsQueryDto extends MemberPageDto {
  @ApiPropertyOptional({ enum: ContentStatus })
  @IsOptional()
  @IsEnum(ContentStatus)
  status?: ContentStatus;
  @ApiPropertyOptional({ format: 'uuid', description: 'Review của một sách' })
  @IsOptional()
  @IsUUID()
  bookId?: string;
}
export class MemberComplaintsQueryDto extends MemberPageDto {
  @ApiPropertyOptional({ enum: ComplaintStatus })
  @IsOptional()
  @IsEnum(ComplaintStatus)
  status?: ComplaintStatus;
  @ApiPropertyOptional({ enum: ComplaintType })
  @IsOptional()
  @IsEnum(ComplaintType)
  type?: ComplaintType;
}
export class MemberReturnsQueryDto extends MemberPageDto {
  @ApiPropertyOptional({ enum: ReturnStatus })
  @IsOptional()
  @IsEnum(ReturnStatus)
  status?: ReturnStatus;
}
export class TransactionsQueryDto extends MemberPageDto {
  @ApiPropertyOptional({ enum: ['payment', 'refund'] })
  @IsOptional()
  @IsIn(['payment', 'refund'])
  kind?: 'payment' | 'refund';
}
export class ReviewCreateDto {
  @ApiProperty({ minimum: 1, maximum: 5 })
  @IsInt()
  @Min(1)
  @Max(5)
  rating: number;
  @ApiPropertyOptional()
  @ValidateIf((_, v) => v !== undefined)
  @Transform(trim)
  @IsString()
  @Length(1, 150)
  title?: string;
  @ApiPropertyOptional()
  @ValidateIf((_, v) => v !== undefined)
  @Transform(trim)
  @IsString()
  @Length(1, 5000)
  content?: string;
  @ApiPropertyOptional({ type: [String], maxItems: 5 })
  @ValidateIf((_, v) => v !== undefined)
  @IsArray()
  @ArrayMaxSize(5)
  @ArrayUnique()
  @IsString({ each: true })
  @Length(1, 2048, { each: true })
  imageUrls?: string[];
}
export class ComplaintCreateDto {
  @ApiProperty({ enum: ComplaintType })
  @IsEnum(ComplaintType)
  type: ComplaintType;
  @ApiPropertyOptional({ format: 'uuid' })
  @ValidateIf((_, v) => v !== undefined)
  @IsUUID()
  orderId?: string;
  @ApiProperty() @Transform(trim) @IsString() @Length(1, 200) subject: string;
  @ApiProperty() @Transform(trim) @IsString() @Length(1, 5000) content: string;
  @ApiPropertyOptional({
    type: [String],
    maxItems: 5,
    description:
      'Đường dẫn private từ uploads/support-evidence, không gửi signed URL.',
  })
  @ValidateIf((_, v) => v !== undefined)
  @IsArray()
  @ArrayMaxSize(5)
  @ArrayUnique()
  @IsString({ each: true })
  @Length(1, 2048, { each: true })
  imageUrls?: string[];
}
export class ReturnCreateDto {
  @ApiProperty({ format: 'uuid' }) @IsUUID() orderId: string;
  @ApiProperty() @Transform(trim) @IsString() @Length(1, 5000) reason: string;
  @ApiProperty({ type: [String], minItems: 1, maxItems: 5 })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(5)
  @ArrayUnique()
  @IsString({ each: true })
  @Length(1, 2048, { each: true })
  imageUrls: string[];
  @ApiProperty({ enum: [true] }) @Equals(true) sealConfirmed: true;
}
export class RefundDto {
  @ApiProperty() @Transform(trim) @IsString() @Length(1, 100) bankName: string;
  @ApiProperty()
  @Transform(trim)
  @IsString()
  @Length(1, 30)
  @Matches(/^[a-zA-Z0-9]+$/)
  bankAccountNumber: string;
  @ApiProperty()
  @Transform(trim)
  @IsString()
  @Length(1, 100)
  bankAccountName: string;
  @ApiPropertyOptional()
  @ValidateIf((_, v) => v !== undefined)
  @IsBoolean()
  saveAsDefault?: boolean;
}
