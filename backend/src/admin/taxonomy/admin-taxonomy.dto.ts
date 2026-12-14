import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsInt,
  IsOptional,
  IsString,
  IsUrl,
  IsUUID,
  ArrayMaxSize,
  ArrayMinSize,
  ArrayUnique,
  IsIn,
  IsArray,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import { Transform } from 'class-transformer';
import { IsId } from '../../common/ids';
import { PageQueryDto } from '../../common/dto/page.dto';

const SLUG_RULE = /^[a-z0-9]+(-[a-z0-9]+)*$/;

/** Cắt khoảng trắng hai đầu (tên toàn khoảng trắng thì bị MinLength(1) chặn). */
const trim = () => Transform(({ value }) => (typeof value === 'string' ? value.trim() : value));
/** Slug rỗng = bỏ trống → tự sinh từ name (không bị `@Matches` chặn). */
const emptyToUndefined = () => Transform(({ value }) => (value === '' ? undefined : value));

export class TaxonomyQueryDto extends PageQueryDto {
  @ApiPropertyOptional({ description: 'Tìm theo tên (không phân biệt dấu)' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  q?: string;

  @ApiPropertyOptional({
    example: 'updated_desc',
    description: 'Tên: name, created, updated, books (số sách), riêng danh mục có thêm order (thứ tự shop) + `_asc|_desc`',
  })
  @IsOptional()
  @Matches(/^[a-z_]+_(asc|desc)$/, { message: 'sort phải dạng <tên>_<asc|desc>' })
  sort?: string;
}

export class CategoryQueryDto extends TaxonomyQueryDto {
  @ApiPropertyOptional({ enum: ['top', 'sub'], description: 'top = danh mục gốc, sub = danh mục con' })
  @IsOptional()
  @IsIn(['top', 'sub'])
  level?: 'top' | 'sub';
}

export class SaveCategoryDto {
  @ApiProperty({ maxLength: 100 })
  @trim()
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  name: string;

  @ApiPropertyOptional({ description: 'Bỏ trống → tự sinh từ name' })
  @emptyToUndefined()
  @IsOptional()
  @Matches(SLUG_RULE, { message: 'slug chỉ gồm chữ thường, số và dấu gạch ngang' })
  @MaxLength(120)
  slug?: string;

  @ApiPropertyOptional({
    format: 'uuid',
    description: 'Danh mục cha (tối đa 2 cấp — cha phải là danh mục gốc)',
  })
  @IsOptional()
  @IsUUID()
  parentId?: string | null;

  @ApiPropertyOptional({ default: 0 })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(10000)
  sortOrder?: number;
}

export class SaveAuthorDto {
  @ApiProperty({ maxLength: 150 })
  @trim()
  @IsString()
  @MinLength(1)
  @MaxLength(150)
  name: string;

  @ApiPropertyOptional({ description: 'Bỏ trống → tự sinh từ name' })
  @emptyToUndefined()
  @IsOptional()
  @Matches(SLUG_RULE, { message: 'slug chỉ gồm chữ thường, số và dấu gạch ngang' })
  @MaxLength(160)
  slug?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  bio?: string | null;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUrl({ require_tld: false })
  avatarUrl?: string | null;
}

export class SavePublisherDto {
  @ApiProperty({ maxLength: 150 })
  @trim()
  @IsString()
  @MinLength(1)
  @MaxLength(150)
  name: string;

  @ApiPropertyOptional({ description: 'Bỏ trống → tự sinh từ name' })
  @emptyToUndefined()
  @IsOptional()
  @Matches(SLUG_RULE, { message: 'slug chỉ gồm chữ thường, số và dấu gạch ngang' })
  @MaxLength(160)
  slug?: string;
}

export class TaxonomyBulkActionDto {
  @ApiProperty({ type: [String], minItems: 1, maxItems: 100 })
  @IsArray() @ArrayMinSize(1) @ArrayMaxSize(100) @ArrayUnique() @IsId({ each: true })
  ids: string[];

  // Categories and authors have no active/inactive column in the current schema.
  @ApiProperty({ enum: ['delete'] }) @IsIn(['delete']) action: 'delete';
}

export class TaxonomyBulkResultDto {
  @ApiProperty() succeeded: number;
  @ApiProperty({ type: [Object] }) failed: { id: string; reason: string }[];
}

// ---------- Response DTOs ----------

export class AdminCategoryRowDto {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty() name: string;
  @ApiProperty() slug: string;
  @ApiProperty({ format: 'uuid', nullable: true }) parentId: string | null;
  @ApiProperty({ nullable: true, description: 'Tên danh mục cha' }) parentName: string | null;
  @ApiProperty() sortOrder: number;
  @ApiProperty({ description: 'Số sách gắn trực tiếp với danh mục' }) bookCount: number;
  @ApiProperty() createdAt: Date;
  @ApiProperty() updatedAt: Date;
}

export class AdminAuthorRowDto {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty() name: string;
  @ApiProperty() slug: string;
  @ApiProperty({ nullable: true }) bio: string | null;
  @ApiProperty({ nullable: true }) avatarUrl: string | null;
  @ApiProperty() bookCount: number;
  @ApiProperty() createdAt: Date;
  @ApiProperty() updatedAt: Date;
}

export class AdminPublisherRowDto {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty() name: string;
  @ApiProperty() slug: string;
  @ApiProperty() bookCount: number;
  @ApiProperty() createdAt: Date;
  @ApiProperty() updatedAt: Date;
}

class LookupItemDto {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty() name: string;
}

class CategoryLookupItemDto extends LookupItemDto {
  @ApiProperty({ format: 'uuid', nullable: true }) parentId: string | null;
}

export class AdminLookupsDto {
  @ApiProperty({ type: [CategoryLookupItemDto] }) categories: CategoryLookupItemDto[];
  @ApiProperty({ type: [LookupItemDto] }) authors: LookupItemDto[];
  @ApiProperty({ type: [LookupItemDto] }) publishers: LookupItemDto[];
  @ApiProperty({ type: [String], example: ['active', 'hidden', 'discontinued'] })
  bookStatuses: string[];
}
