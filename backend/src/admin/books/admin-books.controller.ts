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
      'Lọc `q` (tên sách không phân biệt dấu, slug hoặc tên tác giả), `status`, `categoryId`, `authorId`, `publisherId`, `inStock`; sort: `created`, `updated`, `title`, `price` (giá bán thực tế), `stock`, `sold` + `_asc|_desc`. Không gồm sách đã xóa mềm.',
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
    const book = await this.service.detail(id);
    await this.audit.log({
      adminId: admin.id,
      action: 'book.create',
      entityType: 'book',
      entityId: id,
      newValues: {
        title: book.title,
        slug: book.slug,
        price: book.price,
        salePrice: book.salePrice,
        status: book.status,
        stock: book.stock,
        authorIds: book.authors.map((a) => a.id),
        categoryIds: book.categories.map((c) => c.id),
      },
      req,
    });
    return book;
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
    const { before, after } = await this.service.update(id, dto);
    await this.audit.log({
      adminId: admin.id,
      action: 'book.update',
      entityType: 'book',
      entityId: id,
      oldValues: before,
      newValues: after,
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
    const before = await this.service.remove(id);
    await this.audit.log({
      adminId: admin.id,
      action: 'book.delete',
      entityType: 'book',
      entityId: id,
      oldValues: before,
      req,
    });
    return { message: 'Đã xóa sách' };
  }

  @Post('bulk-action')
  @HttpCode(200)
  @ApiOperation({
    summary: 'Thao tác hàng loạt (activate / hide / discontinue / delete)',
    description:
      'Trả 200 kể cả khi một số id lỗi — xem mảng `failed` (sách đã xóa mềm báo "Không tìm thấy sách"). Ghi mỗi cuốn đã đổi một dòng `audit_logs` (`book.bulk_status` hoặc `book.bulk_delete`).',
  })
  @ApiData(BulkActionResultDto, { description: 'Kết quả từng phần' })
  @ApiErrors(E.unauthorized(), E.forbidden(), E.validation({}))
  async bulkAction(@CurrentUser() admin: AuthUser, @Body() dto: BulkBookActionDto, @Req() req: Request) {
    const { changed, ...result } = await this.service.bulkAction(dto);
    for (const change of changed) {
      await this.audit.log({
        adminId: admin.id,
        action: dto.action === 'delete' ? 'book.bulk_delete' : 'book.bulk_status',
        entityType: 'book',
        entityId: change.id,
        oldValues: change.before,
        newValues: change.after,
        req,
      });
    }
    return result;
  }
}
