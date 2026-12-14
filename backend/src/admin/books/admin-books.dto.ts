import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsEnum,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUrl,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import { IsId } from '../../common/ids';
import { PageQueryDto } from '../../common/dto/page.dto';
import { BookStatus } from '../../entities';

/** Cắt khoảng trắng hai đầu (tên toàn khoảng trắng thì bị MinLength(1) chặn). */
const trim = () => Transform(({ value }) => (typeof value === 'string' ? value.trim() : value));
/** Slug rỗng = bỏ trống → tự sinh từ title (không bị `@Matches` chặn). */
const emptyToUndefined = () => Transform(({ value }) => (value === '' ? undefined : value));

/** Giá tối đa (VND): đủ lớn cho mọi sách, và `price × quantity` không tràn ở các bảng đơn hàng. */
export const MAX_PRICE = 1_000_000_000;

export class AdminBookQueryDto extends PageQueryDto {
  @ApiPropertyOptional({ description: 'Tìm theo tên sách (không phân biệt dấu), slug hoặc tên tác giả' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  q?: string;

  @ApiPropertyOptional({ enum: BookStatus })
  @IsOptional()
  @IsEnum(BookStatus)
  status?: BookStatus;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  categoryId?: string;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsId()
  authorId?: string;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  publisherId?: string;

  @ApiPropertyOptional({ description: 'true = còn hàng, false = hết hàng' })
  @IsOptional()
  @Transform(({ value }) => (value === 'true' ? true : value === 'false' ? false : value))
  @IsBoolean()
  inStock?: boolean;

  @ApiPropertyOptional({
    example: 'created_desc',
    description: 'Tên: created, updated, title, price (giá bán thực tế), stock, sold',
  })
  @IsOptional()
  @Matches(/^[a-z_]+_(asc|desc)$/, { message: 'sort phải dạng <tên>_<asc|desc>' })
  sort?: string;
}

export class SaveBookDto {
  @ApiProperty({ maxLength: 255, example: 'Nhà giả kim' })
  @trim()
  @IsString()
  @MinLength(1)
  @MaxLength(255)
  title: string;

  @ApiPropertyOptional({
    maxLength: 280,
    description: 'Bỏ trống → server tự sinh từ title (và tự thêm hậu tố khi trùng)',
  })
  @emptyToUndefined()
  @IsOptional()
  @Matches(/^[a-z0-9]+(-[a-z0-9]+)*$/, {
    message: 'slug chỉ gồm chữ thường, số và dấu gạch ngang',
  })
  @MaxLength(280)
  slug?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(20000)
  description?: string | null;

  @ApiProperty({ description: 'Giá niêm yết (VND, số nguyên)', example: 120000 })
  @IsInt()
  @Min(0)
  @Max(MAX_PRICE)
  price: number;

  @ApiPropertyOptional({ description: 'Giá bán sau giảm, ≤ price; null = không giảm' })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(MAX_PRICE)
  salePrice?: number | null;

  @ApiPropertyOptional({ description: 'URL ảnh bìa (từ POST /admin/uploads/images)' })
  @IsOptional()
  @IsUrl({ require_tld: false })
  coverUrl?: string | null;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  publisherId?: string | null;

  @ApiPropertyOptional()
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(100000)
  pageCount?: number | null;

  @ApiPropertyOptional()
  @IsOptional()
  @IsInt()
  @Min(1000)
  @Max(3000)
  publishYear?: number | null;

  @ApiPropertyOptional({ default: 'vi', maxLength: 20 })
  @IsOptional()
  @IsString()
  @MaxLength(20)
  language?: string;

  @ApiPropertyOptional({ enum: BookStatus, default: BookStatus.Active })
  @IsOptional()
  @IsEnum(BookStatus)
  status?: BookStatus;

  @ApiPropertyOptional({ type: [String], description: 'Danh sách id tác giả (thứ tự hiển thị)' })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(10)
  @IsId({ each: true })
  authorIds?: string[];

  @ApiPropertyOptional({ type: [String], description: 'Danh sách id danh mục' })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(10)
  @IsUUID(undefined, { each: true })
  categoryIds?: string[];

  @ApiPropertyOptional({
    type: [String],
    description: 'Ảnh gallery: danh sách URL thay thế toàn bộ, thứ tự = thứ tự hiển thị',
  })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(10)
  @IsUrl({ require_tld: false }, { each: true })
  imageUrls?: string[];
}

export class CreateBookDto extends SaveBookDto {
  @ApiPropertyOptional({
    description:
      'Tồn kho ban đầu (chỉ khi tạo; ghi một dòng stock_movements `adjustment`). Sửa tồn sau này dùng API Inventory',
    default: 0,
  })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(1_000_000)
  initialStock?: number;
}

export class BulkBookActionDto {
  @ApiProperty({
    enum: ['activate', 'hide', 'discontinue', 'delete'],
    description: 'activate/hide/discontinue đổi `status`; delete = xóa mềm',
  })
  @IsIn(['activate', 'hide', 'discontinue', 'delete'])
  action: 'activate' | 'hide' | 'discontinue' | 'delete';

  @ApiProperty({ type: [String] })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(100)
  @IsUUID(undefined, { each: true })
  ids: string[];
}

// ---------- Response DTOs (Swagger) ----------

class BriefDto {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty() name: string;
  @ApiProperty() slug: string;
}

export class AdminBookRowDto {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty() title: string;
  @ApiProperty() slug: string;
  @ApiProperty({ example: 120000 }) price: number;
  @ApiProperty({ nullable: true, example: 99000 }) salePrice: number | null;
  @ApiProperty({ nullable: true }) coverUrl: string | null;
  @ApiProperty({ enum: BookStatus }) status: BookStatus;
  @ApiProperty() stock: number;
  @ApiProperty() soldCount: number;
  @ApiProperty({ example: 4.5 }) ratingAvg: number;
  @ApiProperty() ratingCount: number;
  @ApiProperty({ type: BriefDto, nullable: true }) publisher: BriefDto | null;
  @ApiProperty({ type: [BriefDto] }) authors: BriefDto[];
  @ApiProperty({ type: [BriefDto] }) categories: BriefDto[];
  @ApiProperty() createdAt: Date;
  @ApiProperty() updatedAt: Date;
}

export class AdminBookDetailDto extends AdminBookRowDto {
  @ApiProperty({ nullable: true }) description: string | null;
  @ApiProperty({ nullable: true }) pageCount: number | null;
  @ApiProperty({ nullable: true }) publishYear: number | null;
  @ApiProperty({ example: 'vi' }) language: string;
  @ApiProperty() favoriteCount: number;
  @ApiProperty() viewCount: number;
  @ApiProperty({ type: [String], description: 'Ảnh gallery theo thứ tự hiển thị' })
  imageUrls: string[];
}

export class BulkActionResultDto {
  @ApiProperty({ description: 'Số bản ghi xử lý thành công' }) succeeded: number;
  @ApiProperty({
    type: 'array',
    items: {
      type: 'object',
      properties: {
        id: { type: 'string', format: 'uuid' },
        reason: { type: 'string', example: 'Không tìm thấy sách' },
      },
    },
  })
  failed: { id: string; reason: string }[];
}
