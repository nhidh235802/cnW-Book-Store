import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsIn,
  IsInt,
  IsObject,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';
import { PageQueryDto } from '../../common/dto/page.dto';

export class AdminInventoryQueryDto extends PageQueryDto {
  @ApiPropertyOptional({ description: 'Tìm theo tên sách hoặc tên tác giả (không phân biệt dấu)' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  q?: string;

  @ApiPropertyOptional({ format: 'uuid', description: 'Lọc theo đúng danh mục này' })
  @IsOptional()
  @IsUUID()
  categoryId?: string;

  @ApiPropertyOptional({
    enum: ['in', 'low', 'out'],
    description: 'in: tồn > ngưỡng. low: tồn ≤ ngưỡng (gồm hết hàng). out: tồn = 0. low/out bỏ sách ngừng kinh doanh.',
  })
  @IsOptional()
  @IsIn(['in', 'low', 'out'])
  stockState?: 'in' | 'low' | 'out';

  @ApiPropertyOptional({ example: 'stock_asc', description: 'Tên: stock, title, updated' })
  @IsOptional()
  @Matches(/^[a-z_]+_(asc|desc)$/, { message: 'sort phải dạng <tên>_<asc|desc>' })
  sort?: string;
}

export class AdminStockImportQueryDto extends PageQueryDto {
  @ApiPropertyOptional({ description: 'Tìm theo nhà cung cấp hoặc ghi chú (không phân biệt dấu)' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  q?: string;

  @ApiPropertyOptional({ example: 'created_desc', description: 'Tên: created, cost' })
  @IsOptional()
  @Matches(/^[a-z_]+_(asc|desc)$/, { message: 'sort phải dạng <tên>_<asc|desc>' })
  sort?: string;
}

export class AdjustStockDto {
  @ApiProperty({ enum: ['increase', 'decrease', 'set'] })
  @IsIn(['increase', 'decrease', 'set'])
  type: 'increase' | 'decrease' | 'set';

  @ApiProperty({ description: 'increase/decrease: ≥1. set: ≥0 (giá trị tồn mới).' })
  @IsInt()
  @Min(0)
  @Max(1_000_000)
  quantity: number;

  @ApiPropertyOptional({ maxLength: 500 })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  note?: string;
}

class ImportItemDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  bookId: string;

  @ApiProperty({ minimum: 1 })
  @IsInt()
  @Min(1)
  @Max(1_000_000)
  quantity: number;

  @ApiProperty({ minimum: 0, maximum: 1_000_000_000, description: 'Giá nhập một cuốn (VND)' })
  @IsInt()
  @Min(0)
  @Max(1_000_000_000)
  unitCost: number;
}

export class CreateStockImportDto {
  @ApiPropertyOptional({ maxLength: 150 })
  @IsOptional()
  @IsString()
  @MaxLength(150)
  supplierName?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  note?: string;

  @ApiProperty({ type: [ImportItemDto], minItems: 1, maxItems: 100 })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(100)
  // Chặn phần tử null/không phải object: ValidateNested bỏ qua null, service sẽ đọc `null.bookId` → 500.
  @IsObject({ each: true })
  @ValidateNested({ each: true })
  @Type(() => ImportItemDto)
  items: ImportItemDto[];
}

// ---------- Response DTOs ----------

export class InventoryStatsDto {
  @ApiProperty() totalBooks: number;
  @ApiProperty() lowStock: number;
  @ApiProperty() outOfStock: number;
  @ApiProperty() lowStockThreshold: number;
}

class InventoryRefDto {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty() name: string;
}

export class InventoryRowDto {
  @ApiProperty({ format: 'uuid' }) bookId: string;
  @ApiProperty() title: string;
  @ApiProperty() slug: string;
  @ApiProperty({ nullable: true }) coverUrl: string | null;
  @ApiProperty() status: string;
  @ApiProperty() stock: number;
  @ApiProperty() soldCount: number;
  @ApiProperty() price: number;
  @ApiProperty({ nullable: true }) salePrice: number | null;
  @ApiProperty({ type: [InventoryRefDto], description: 'Theo thứ tự hiển thị, đầu tiên là chính' })
  authors: InventoryRefDto[];
  @ApiProperty({ type: [InventoryRefDto] }) categories: InventoryRefDto[];
  @ApiProperty({ description: 'Ngưỡng tồn thấp chung của cửa hàng' }) lowStockThreshold: number;
  @ApiProperty() updatedAt: Date;
}

export class InventoryBookDto {
  @ApiProperty({ format: 'uuid' }) bookId: string;
  @ApiProperty() title: string;
  @ApiProperty() slug: string;
  @ApiProperty({ nullable: true }) coverUrl: string | null;
  @ApiProperty() status: string;
  @ApiProperty() stock: number;
  @ApiProperty({ description: 'true: sách đã xóa mềm (không nhập/điều chỉnh được nữa)' }) deleted: boolean;
  @ApiProperty({ type: [InventoryRefDto] }) authors: InventoryRefDto[];
}

export class StockMovementRowDto {
  @ApiProperty() id: string;
  @ApiProperty() type: string;
  @ApiProperty() quantity: number;
  @ApiProperty() stockAfter: number;
  @ApiProperty({ nullable: true }) refType: string | null;
  @ApiProperty({ nullable: true, format: 'uuid' }) refId: string | null;
  @ApiProperty({ nullable: true, description: 'order/return: mã đơn; import: tên nhà cung cấp' })
  refLabel: string | null;
  @ApiProperty({ nullable: true }) note: string | null;
  @ApiProperty({ nullable: true }) createdByName: string | null;
  @ApiProperty() createdAt: Date;
}

export class StockImportRowDto {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty({ nullable: true }) supplierName: string | null;
  @ApiProperty({ nullable: true }) note: string | null;
  @ApiProperty() totalCost: number;
  @ApiProperty() itemCount: number;
  @ApiProperty({ nullable: true }) createdByName: string | null;
  @ApiProperty() createdAt: Date;
}

class StockImportItemViewDto {
  @ApiProperty({ format: 'uuid' }) bookId: string;
  @ApiProperty() title: string;
  @ApiProperty() quantity: number;
  @ApiProperty() unitCost: number;
}

export class StockImportDetailDto extends StockImportRowDto {
  @ApiProperty({ type: [StockImportItemViewDto] }) items: StockImportItemViewDto[];
}
