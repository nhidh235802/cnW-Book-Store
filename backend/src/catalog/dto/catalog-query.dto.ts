import { ApiPropertyOptional, ApiProperty } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  IsBoolean,
  IsArray,
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  ArrayNotEmpty,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import { IsId } from '../../common/ids';
import { PageQueryDto } from '../../common/dto/page.dto';

const trim = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;
const boolean = ({ value }: { value: unknown }) =>
  value === 'true' ? true : value === 'false' ? false : value;
const uuidList = ({ value }: { value: unknown }) => {
  if (value === undefined || value === null) return value;
  const values = Array.isArray(value) ? value : [value];
  return values.flatMap((item) =>
    typeof item === 'string'
      ? item.split(',').map((part) => part.trim()).filter(Boolean)
      : [item],
  );
};
export const BOOK_SORTS = [
  'created_desc',
  'price_asc',
  'price_desc',
  'sold_desc',
  'rating_desc',
  'title_asc',
] as const;

export class BookQueryDto extends PageQueryDto {
  @ApiPropertyOptional({ minLength: 2, maxLength: 100 })
  @IsOptional()
  @Transform(trim)
  @IsString()
  @MinLength(2)
  @MaxLength(100)
  q?: string;

  @ApiPropertyOptional({ type: [String], description: 'UUID hoặc danh sách UUID phân tách bằng dấu phẩy; khớp bất kỳ mục nào.' })
  @IsOptional()
  @Transform(uuidList)
  @IsArray()
  @ArrayNotEmpty()
  @IsUUID('all', { each: true })
  categoryId?: string[];
  @ApiPropertyOptional({ type: [String], description: 'UUID hoặc danh sách UUID phân tách bằng dấu phẩy; khớp bất kỳ mục nào.' })
  @IsOptional()
  @Transform(uuidList)
  @IsArray()
  @ArrayNotEmpty()
  @IsId({ each: true })
  authorId?: string[];
  @ApiPropertyOptional({ type: [String], description: 'UUID hoặc danh sách UUID phân tách bằng dấu phẩy; khớp bất kỳ mục nào.' })
  @IsOptional()
  @Transform(uuidList)
  @IsArray()
  @ArrayNotEmpty()
  @IsUUID('all', { each: true })
  publisherId?: string[];

  @ApiPropertyOptional({ minimum: 0, maximum: Number.MAX_SAFE_INTEGER })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(Number.MAX_SAFE_INTEGER)
  minPrice?: number;
  @ApiPropertyOptional({ minimum: 0, maximum: Number.MAX_SAFE_INTEGER })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(Number.MAX_SAFE_INTEGER)
  maxPrice?: number;
  @ApiPropertyOptional({ minimum: 1, maximum: 5 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(1)
  @Max(5)
  minRating?: number;
  @ApiPropertyOptional({ type: Boolean })
  @IsOptional()
  @Transform(boolean)
  @IsBoolean()
  inStock?: boolean;
  @ApiPropertyOptional({ enum: BOOK_SORTS, default: 'created_desc' })
  @IsOptional()
  @IsIn(BOOK_SORTS)
  sort?: string;
}

export class DirectoryQueryDto extends PageQueryDto {
  @ApiPropertyOptional({ maxLength: 100 })
  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(100)
  q?: string;
  @ApiPropertyOptional({
    enum: ['name_asc', 'name_desc', 'created_desc'],
    default: 'name_asc',
  })
  @IsOptional()
  @IsIn(['name_asc', 'name_desc', 'created_desc'])
  sort?: string;
}

export class SuggestionQueryDto {
  @ApiProperty({ minLength: 2, maxLength: 100 })
  @Transform(trim)
  @IsString()
  @MinLength(2)
  @MaxLength(100)
  q: string;
  @ApiPropertyOptional({ default: 8, minimum: 1, maximum: 20 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(20)
  limit = 8;
}

export class RelatedQueryDto {
  @ApiPropertyOptional({ default: 5, minimum: 1, maximum: 20 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(20)
  limit = 5;
}

export class ReviewQueryDto extends PageQueryDto {
  @ApiPropertyOptional({ minimum: 1, maximum: 5 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(5)
  rating?: number;
  @ApiPropertyOptional({ type: Boolean })
  @IsOptional()
  @Transform(boolean)
  @IsBoolean()
  hasImage?: boolean;
  @ApiPropertyOptional({ type: Boolean })
  @IsOptional()
  @Transform(boolean)
  @IsBoolean()
  verifiedOnly?: boolean;
  @ApiPropertyOptional({
    enum: ['created_desc', 'created_asc'],
    default: 'created_desc',
  })
  @IsOptional()
  @IsIn(['created_desc', 'created_asc'])
  sort?: string;
}
