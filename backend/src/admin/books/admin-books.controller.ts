import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  Query,
  Req,
} from '@nestjs/common';
import { ApiOperation, ApiParam, ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';
import { AuditService } from '../../audit/audit.service';
import { CurrentUser, type AuthUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { ApiAuth, ApiData, ApiErrors, ApiPaged, E } from '../../common/swagger/api-docs';
import { UserRole } from '../../entities';
import {
  AdminBookDetailDto,
  AdminBookQueryDto,
  AdminBookRowDto,
  BulkActionResultDto,
  BulkBookActionDto,
  CreateBookDto,
  SaveBookDto,
} from './admin-books.dto';
import { AdminBooksService } from './admin-books.service';

const uuidPipe = new ParseUUIDPipe({ errorHttpStatusCode: 422 });
const idParam = () => ApiParam({ name: 'id', format: 'uuid', description: 'Id sách' });

/** A01 Quản lý kho — CRUD sách. Đổi tồn kho dùng nhóm Admin / Inventory. */
@ApiTags('Admin / Books')
@ApiAuth()
@Roles(UserRole.Admin)
@Controller('admin/books')
export class AdminBooksController {
  constructor(
    private readonly service: AdminBooksService,
    private readonly audit: AuditService,
  ) {}

  @Get()
  @ApiOperation({
    summary: 'Danh sách sách (admin)',
    description:
      'Lọc `q` (tên, không phân biệt dấu), `status`, `categoryId`, `authorId`, `publisherId`, `inStock`; sort: `created`, `updated`, `title`, `price`, `stock`, `sold` + `_asc|_desc`. Không gồm sách đã xóa mềm.',
  })
  @ApiPaged(AdminBookRowDto, 'Trang sách')
  @ApiErrors(E.unauthorized(), E.forbidden(), E.validation({}))
  list(@Query() query: AdminBookQueryDto) {
    return this.service.list(query);
  }

  @Get(':id')
  @idParam()
  @ApiOperation({ summary: 'Chi tiết một sách (mở form Edit)' })
  @ApiData(AdminBookDetailDto, { description: 'Sách' })
  @ApiErrors(E.unauthorized(), E.forbidden(), E.notFound('sách'), E.validation({}))
  detail(@Param('id', uuidPipe) id: string) {
    return this.service.detail(id);
  }

  @Post()
  @ApiOperation({
    summary: 'Tạo sách mới',
    description:
      'Bỏ trống `slug` → tự sinh từ `title`. `initialStock` ghi tồn ban đầu kèm một dòng `stock_movements`. Ảnh gửi dạng URL (upload trước qua `POST /admin/uploads/images`). Ghi `audit_logs` (`book.create`).',
  })
  @ApiData(AdminBookDetailDto, { status: 201, description: 'Sách vừa tạo' })
  @ApiErrors(
    E.unauthorized(),
    E.forbidden(),
    E.conflict('Slug đã tồn tại'),
    E.validation({}),
  )
  async create(@CurrentUser() admin: AuthUser, @Body() dto: CreateBookDto, @Req() req: Request) {
    const id = await this.service.create(dto, admin.id);
    await this.audit.log({
      adminId: admin.id,
      action: 'book.create',
      entityType: 'book',
      entityId: id,
      newValues: { title: dto.title },
      req,
    });
    return this.service.detail(id);
  }

  @Put(':id')
  @idParam()
  @ApiOperation({
    summary: 'Cập nhật sách (gửi đủ toàn bộ trường như POST)',
    description:
      '`imageUrls` thay thế toàn bộ gallery (thứ tự = thứ tự hiển thị). Tồn kho bị bỏ qua khi sửa — đổi qua API Inventory. Ghi `audit_logs` (`book.update`).',
  })
  @ApiData(AdminBookDetailDto, { description: 'Sách sau khi sửa' })
  @ApiErrors(
    E.unauthorized(),
    E.forbidden(),
    E.notFound('sách'),
    E.conflict('Slug đã tồn tại'),
    E.validation({}),
  )
  async update(
    @CurrentUser() admin: AuthUser,
    @Param('id', uuidPipe) id: string,
    @Body() dto: SaveBookDto,
    @Req() req: Request,
  ) {
    await this.service.update(id, dto);
    await this.audit.log({
      adminId: admin.id,
      action: 'book.update',
      entityType: 'book',
      entityId: id,
      newValues: { title: dto.title },
      req,
    });
    return this.service.detail(id);
  }

  @Delete(':id')
  @idParam()
  @ApiOperation({
    summary: 'Xóa sách (xóa mềm)',
    description:
      'Sách biến mất khỏi shop; đơn hàng cũ không ảnh hưởng vì `order_items` giữ snapshot. Nếu chỉ muốn ngừng bán, dùng `status = hidden/discontinued`. Ghi `audit_logs` (`book.delete`).',
  })
  @ApiData(null, { description: 'Đã xóa' })
  @ApiErrors(E.unauthorized(), E.forbidden(), E.notFound('sách'), E.validation({}))
  async remove(@CurrentUser() admin: AuthUser, @Param('id', uuidPipe) id: string, @Req() req: Request) {
    await this.service.remove(id);
    await this.audit.log({
      adminId: admin.id,
      action: 'book.delete',
      entityType: 'book',
      entityId: id,
      req,
    });
    return { message: 'Đã xóa sách' };
  }

  @Post('bulk-action')
  @HttpCode(200)
  @ApiOperation({
    summary: 'Thao tác hàng loạt (activate / hide / discontinue / delete)',
    description: 'Trả 200 kể cả khi một số id lỗi — xem mảng `failed`. Ghi `audit_logs` (`book.bulk_action`).',
  })
  @ApiData(BulkActionResultDto, { description: 'Kết quả từng phần' })
  @ApiErrors(E.unauthorized(), E.forbidden(), E.validation({}))
  async bulkAction(@CurrentUser() admin: AuthUser, @Body() dto: BulkBookActionDto, @Req() req: Request) {
    const result = await this.service.bulkAction(dto);
    await this.audit.log({
      adminId: admin.id,
      action: 'book.bulk_action',
      entityType: 'book',
      newValues: { action: dto.action, ids: dto.ids, failed: result.failed },
      req,
    });
    return result;
  }
}
