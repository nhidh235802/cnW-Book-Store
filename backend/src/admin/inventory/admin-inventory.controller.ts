import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Req,
} from '@nestjs/common';
import { ApiOperation, ApiParam, ApiProperty, ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';
import { AuditService } from '../../audit/audit.service';
import { CurrentUser, type AuthUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { PageQueryDto } from '../../common/dto/page.dto';
import { ApiAuth, ApiData, ApiErrors, ApiPaged, E } from '../../common/swagger/api-docs';
import { UserRole } from '../../entities';
import {
  AdjustStockDto,
  AdminInventoryQueryDto,
  AdminStockImportQueryDto,
  CreateStockImportDto,
  InventoryBookDto,
  InventoryRowDto,
  InventoryStatsDto,
  StockImportDetailDto,
  StockImportRowDto,
  StockMovementRowDto,
} from './admin-inventory.dto';
import { AdminInventoryService } from './admin-inventory.service';

const uuidPipe = new ParseUUIDPipe({ errorHttpStatusCode: 422 });
const bookIdParam = () => ApiParam({ name: 'bookId', format: 'uuid', description: 'Id sách' });

class AdjustStockResultDto {
  @ApiProperty({ format: 'uuid' }) bookId: string;
  @ApiProperty() stock: number;
}

/** A01 phần kho — tồn kho, điều chỉnh, phiếu nhập. Ngưỡng tồn thấp là global (Admin / Settings). */
@ApiTags('Admin / Inventory')
@ApiAuth()
@Roles(UserRole.Admin)
@Controller('admin/inventory')
export class AdminInventoryController {
  constructor(
    private readonly service: AdminInventoryService,
    private readonly audit: AuditService,
  ) {}

  @Get('stats')
  @ApiOperation({ summary: 'Thống kê tồn kho' })
  @ApiData(InventoryStatsDto, { description: 'Thống kê tồn kho' })
  @ApiErrors(E.unauthorized(), E.forbidden())
  stats() {
    return this.service.stats();
  }

  @Get()
  @ApiOperation({
    summary: 'Danh sách tồn kho',
    description: 'Lọc `q` (tên sách/tác giả), `categoryId`, `stockState` (in/low/out); sort `stock`/`title`/`updated`.',
  })
  @ApiPaged(InventoryRowDto, 'Trang tồn kho')
  @ApiErrors(E.unauthorized(), E.forbidden(), E.validation({}))
  list(@Query() query: AdminInventoryQueryDto) {
    return this.service.list(query);
  }

  @Post('imports')
  @ApiOperation({
    summary: 'Tạo phiếu nhập kho',
    description:
      '1–100 dòng, `bookId` không lặp. Cộng tồn từng sách, ghi `stock_movements` (`type=import`) và `audit_logs` (`inventory.import`).',
  })
  @ApiData(StockImportDetailDto, { status: 201, description: 'Phiếu nhập vừa tạo' })
  @ApiErrors(E.unauthorized(), E.forbidden(), E.validation({}))
  async createImport(
    @CurrentUser() admin: AuthUser,
    @Body() dto: CreateStockImportDto,
    @Req() req: Request,
  ) {
    const id = await this.service.createImport(dto, admin.id);
    await this.audit.log({
      adminId: admin.id,
      action: 'inventory.import',
      entityType: 'stock_import',
      entityId: id,
      newValues: { supplierName: dto.supplierName, items: dto.items },
      req,
    });
    return this.service.importDetail(id);
  }

  @Get('imports')
  @ApiOperation({
    summary: 'Danh sách phiếu nhập kho',
    description: 'Lọc `q` (nhà cung cấp/ghi chú); sort `created`/`cost` (mặc định mới nhất).',
  })
  @ApiPaged(StockImportRowDto, 'Trang phiếu nhập')
  @ApiErrors(E.unauthorized(), E.forbidden(), E.validation({}))
  listImports(@Query() query: AdminStockImportQueryDto) {
    return this.service.listImports(query);
  }

  @Get('imports/:id')
  @ApiParam({ name: 'id', format: 'uuid', description: 'Id phiếu nhập' })
  @ApiOperation({ summary: 'Chi tiết phiếu nhập kho' })
  @ApiData(StockImportDetailDto, { description: 'Phiếu nhập' })
  @ApiErrors(E.unauthorized(), E.forbidden(), E.notFound('phiếu nhập'), E.validation({}))
  importDetail(@Param('id', uuidPipe) id: string) {
    return this.service.importDetail(id);
  }

  // Khai báo sau các route tĩnh (`stats`, `imports`) để không nuốt chúng.
  @Get(':bookId')
  @bookIdParam()
  @ApiOperation({ summary: 'Tồn kho một sách (kể cả sách đã xóa mềm)' })
  @ApiData(InventoryBookDto, { description: 'Tồn kho của sách' })
  @ApiErrors(E.unauthorized(), E.forbidden(), E.notFound('sách'), E.validation({}))
  book(@Param('bookId', uuidPipe) bookId: string) {
    return this.service.book(bookId);
  }

  @Post(':bookId/adjustments')
  @bookIdParam()
  @ApiOperation({
    summary: 'Điều chỉnh tồn kho một sách',
    description:
      '`type=increase|decrease` dùng `quantity` (≥1) để cộng/trừ; `type=set` đặt tồn về đúng `quantity` (≥0). Ghi `stock_movements` (`type=adjustment`) và `audit_logs` (`inventory.adjust`).',
  })
  @ApiData(AdjustStockResultDto, { description: 'Tồn kho sau khi điều chỉnh' })
  @ApiErrors(E.unauthorized(), E.forbidden(), E.notFound('sách'), E.validation({}))
  async adjust(
    @CurrentUser() admin: AuthUser,
    @Param('bookId', uuidPipe) bookId: string,
    @Body() dto: AdjustStockDto,
    @Req() req: Request,
  ) {
    const { previousStock, ...result } = await this.service.adjust(bookId, dto, admin.id);
    await this.audit.log({
      adminId: admin.id,
      action: 'inventory.adjust',
      entityType: 'book',
      entityId: bookId,
      oldValues: { stock: previousStock },
      newValues: { stock: result.stock, type: dto.type, quantity: dto.quantity, note: dto.note ?? null },
      req,
    });
    return result;
  }

  @Get(':bookId/movements')
  @bookIdParam()
  @ApiOperation({ summary: 'Lịch sử biến động tồn kho của một sách' })
  @ApiPaged(StockMovementRowDto, 'Trang lịch sử biến động')
  @ApiErrors(E.unauthorized(), E.forbidden(), E.notFound('sách'), E.validation({}))
  movements(@Param('bookId', uuidPipe) bookId: string, @Query() query: PageQueryDto) {
    return this.service.movements(bookId, query);
  }

  @Get(':bookId/adjustments')
  @bookIdParam()
  @ApiOperation({ summary: 'Lịch sử điều chỉnh tồn kho (tương thích Admin API Design)' })
  @ApiPaged(StockMovementRowDto, 'Trang lịch sử điều chỉnh tồn kho')
  @ApiErrors(E.unauthorized(), E.forbidden(), E.notFound('sách'), E.validation({}))
  adjustments(@Param('bookId', uuidPipe) bookId: string, @Query() query: PageQueryDto) {
    return this.service.movements(bookId, query);
  }
}
