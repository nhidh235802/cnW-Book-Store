import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  Query,
  Req,
  HttpCode,
} from '@nestjs/common';
import { ApiOperation, ApiParam, ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';
import { AuditService } from '../../audit/audit.service';
import { CurrentUser, type AuthUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { ApiAuth, ApiData, ApiErrors, ApiPaged, E } from '../../common/swagger/api-docs';
import { UserRole } from '../../entities';
import {
  AdminAuthorRowDto,
  AdminCategoryRowDto,
  AdminLookupsDto,
  AdminPublisherRowDto,
  SaveAuthorDto,
  SaveCategoryDto,
  SavePublisherDto,
  TaxonomyBulkActionDto,
  TaxonomyBulkResultDto,
  TaxonomyQueryDto,
} from './admin-taxonomy.dto';
import { AdminTaxonomyService } from './admin-taxonomy.service';

const uuidPipe = new ParseUUIDPipe({ errorHttpStatusCode: 422 });
const idParam = (what: string) =>
  ApiParam({ name: 'id', format: 'uuid', description: `Id ${what}` });
const crudErrors = (what: string) =>
  ApiErrors(E.unauthorized(), E.forbidden(), E.notFound(what), E.validation({}));

/** A01 — quản lý danh mục. */
@ApiTags('Admin / Categories')
@ApiAuth()
@Roles(UserRole.Admin)
@Controller('admin/categories')
export class AdminCategoriesController {
  constructor(
    private readonly service: AdminTaxonomyService,
    private readonly audit: AuditService,
  ) {}

  @Get()
  @ApiOperation({
    summary: 'Danh sách danh mục',
    description: 'Lọc `q`; sort `name`/`created` + `_asc|_desc` (mặc định theo `sortOrder`).',
  })
  @ApiPaged(AdminCategoryRowDto, 'Trang danh mục')
  @ApiErrors(E.unauthorized(), E.forbidden(), E.validation({}))
  list(@Query() query: TaxonomyQueryDto) {
    return this.service.listCategories(query);
  }

  @Get(':id')
  @idParam('danh mục')
  @ApiOperation({ summary: 'Chi tiết danh mục' })
  @ApiData(AdminCategoryRowDto, { description: 'Danh mục' })
  @crudErrors('danh mục')
  detail(@Param('id', uuidPipe) id: string) {
    return this.service.categoryDetail(id);
  }

  @Post()
  @ApiOperation({
    summary: 'Tạo danh mục',
    description: 'Bỏ trống `slug` → tự sinh từ `name`. Tối đa 2 cấp. Ghi `audit_logs` (`category.create`).',
  })
  @ApiData(AdminCategoryRowDto, { status: 201, description: 'Danh mục vừa tạo' })
  @ApiErrors(E.unauthorized(), E.forbidden(), E.conflict('Slug đã tồn tại'), E.validation({}))
  async create(@CurrentUser() admin: AuthUser, @Body() dto: SaveCategoryDto, @Req() req: Request) {
    const id = await this.service.createCategory(dto);
    await this.audit.log({
      adminId: admin.id,
      action: 'category.create',
      entityType: 'category',
      entityId: id,
      newValues: { name: dto.name },
      req,
    });
    return this.service.categoryDetail(id);
  }

  @Put(':id')
  @idParam('danh mục')
  @ApiOperation({ summary: 'Cập nhật danh mục', description: 'Ghi `audit_logs` (`category.update`).' })
  @ApiData(AdminCategoryRowDto, { description: 'Danh mục sau khi sửa' })
  @ApiErrors(
    E.unauthorized(),
    E.forbidden(),
    E.notFound('danh mục'),
    E.conflict('Slug đã tồn tại'),
    E.validation({}),
  )
  async update(
    @CurrentUser() admin: AuthUser,
    @Param('id', uuidPipe) id: string,
    @Body() dto: SaveCategoryDto,
    @Req() req: Request,
  ) {
    await this.service.updateCategory(id, dto);
    await this.audit.log({
      adminId: admin.id,
      action: 'category.update',
      entityType: 'category',
      entityId: id,
      newValues: { name: dto.name },
      req,
    });
    return this.service.categoryDetail(id);
  }

  @Delete(':id')
  @idParam('danh mục')
  @ApiOperation({
    summary: 'Xóa danh mục',
    description: 'Còn sách hoặc còn danh mục con thì trả 409. Ghi `audit_logs` (`category.delete`).',
  })
  @ApiData(null, { description: 'Đã xóa' })
  @ApiErrors(
    E.unauthorized(),
    E.forbidden(),
    E.notFound('danh mục'),
    E.conflict('Danh mục còn sách / còn danh mục con'),
    E.validation({}),
  )
  async remove(@CurrentUser() admin: AuthUser, @Param('id', uuidPipe) id: string, @Req() req: Request) {
    await this.service.deleteCategory(id);
    await this.audit.log({
      adminId: admin.id,
      action: 'category.delete',
      entityType: 'category',
      entityId: id,
      req,
    });
    return { message: 'Đã xóa danh mục' };
  }

  @Post('bulk-action')
  @HttpCode(200)
  @ApiOperation({ summary: 'Xóa hàng loạt danh mục', description: 'Danh mục còn sách hoặc danh mục con được trả về trong failed.' })
  @ApiData(TaxonomyBulkResultDto, { description: 'Kết quả từng danh mục' })
  @ApiErrors(E.unauthorized(), E.forbidden(), E.validation({}))
  async bulkAction(@CurrentUser() admin: AuthUser, @Body() dto: TaxonomyBulkActionDto, @Req() req: Request) {
    const result = await this.service.bulkDeleteCategories(dto.ids);
    for (const id of dto.ids.filter((item) => !result.failed.some((f) => f.id === item))) {
      await this.audit.log({ adminId: admin.id, action: 'category.bulk_delete', entityType: 'category', entityId: id, req });
    }
    return result;
  }
}

/** A01 — quản lý tác giả. */
@ApiTags('Admin / Authors')
@ApiAuth()
@Roles(UserRole.Admin)
@Controller('admin/authors')
export class AdminAuthorsController {
  constructor(
    private readonly service: AdminTaxonomyService,
    private readonly audit: AuditService,
  ) {}

  @Get()
  @ApiOperation({ summary: 'Danh sách tác giả', description: 'Lọc `q`; sort `name`/`created`.' })
  @ApiPaged(AdminAuthorRowDto, 'Trang tác giả')
  @ApiErrors(E.unauthorized(), E.forbidden(), E.validation({}))
  list(@Query() query: TaxonomyQueryDto) {
    return this.service.listAuthors(query);
  }

  @Get(':id')
  @idParam('tác giả')
  @ApiOperation({ summary: 'Chi tiết tác giả (kèm số sách)' })
  @ApiData(AdminAuthorRowDto, { description: 'Tác giả' })
  @crudErrors('tác giả')
  detail(@Param('id', uuidPipe) id: string) {
    return this.service.authorDetail(id);
  }

  @Post()
  @ApiOperation({ summary: 'Tạo tác giả', description: 'Ghi `audit_logs` (`author.create`).' })
  @ApiData(AdminAuthorRowDto, { status: 201, description: 'Tác giả vừa tạo' })
  @ApiErrors(E.unauthorized(), E.forbidden(), E.conflict('Slug đã tồn tại'), E.validation({}))
  async create(@CurrentUser() admin: AuthUser, @Body() dto: SaveAuthorDto, @Req() req: Request) {
    const id = await this.service.createAuthor(dto);
    await this.audit.log({
      adminId: admin.id,
      action: 'author.create',
      entityType: 'author',
      entityId: id,
      newValues: { name: dto.name },
      req,
    });
    return this.service.authorDetail(id);
  }

  @Put(':id')
  @idParam('tác giả')
  @ApiOperation({ summary: 'Cập nhật tác giả', description: 'Ghi `audit_logs` (`author.update`).' })
  @ApiData(AdminAuthorRowDto, { description: 'Tác giả sau khi sửa' })
  @ApiErrors(
    E.unauthorized(),
    E.forbidden(),
    E.notFound('tác giả'),
    E.conflict('Slug đã tồn tại'),
    E.validation({}),
  )
  async update(
    @CurrentUser() admin: AuthUser,
    @Param('id', uuidPipe) id: string,
    @Body() dto: SaveAuthorDto,
    @Req() req: Request,
  ) {
    await this.service.updateAuthor(id, dto);
    await this.audit.log({
      adminId: admin.id,
      action: 'author.update',
      entityType: 'author',
      entityId: id,
      newValues: { name: dto.name },
      req,
    });
    return this.service.authorDetail(id);
  }

  @Delete(':id')
  @idParam('tác giả')
  @ApiOperation({
    summary: 'Xóa tác giả',
    description: 'Còn sách thì trả 409. Ghi `audit_logs` (`author.delete`).',
  })
  @ApiData(null, { description: 'Đã xóa' })
  @ApiErrors(
    E.unauthorized(),
    E.forbidden(),
    E.notFound('tác giả'),
    E.conflict('Tác giả còn sách'),
    E.validation({}),
  )
  async remove(@CurrentUser() admin: AuthUser, @Param('id', uuidPipe) id: string, @Req() req: Request) {
    await this.service.deleteAuthor(id);
    await this.audit.log({
      adminId: admin.id,
      action: 'author.delete',
      entityType: 'author',
      entityId: id,
      req,
    });
    return { message: 'Đã xóa tác giả' };
  }

  @Post('bulk-action')
  @HttpCode(200)
  @ApiOperation({ summary: 'Xóa hàng loạt tác giả', description: 'Tác giả còn sách được trả về trong failed.' })
  @ApiData(TaxonomyBulkResultDto, { description: 'Kết quả từng tác giả' })
  @ApiErrors(E.unauthorized(), E.forbidden(), E.validation({}))
  async bulkAction(@CurrentUser() admin: AuthUser, @Body() dto: TaxonomyBulkActionDto, @Req() req: Request) {
    const result = await this.service.bulkDeleteAuthors(dto.ids);
    for (const id of dto.ids.filter((item) => !result.failed.some((f) => f.id === item))) {
      await this.audit.log({ adminId: admin.id, action: 'author.bulk_delete', entityType: 'author', entityId: id, req });
    }
    return result;
  }
}

/** A01 — quản lý nhà xuất bản. */
@ApiTags('Admin / Publishers')
@ApiAuth()
@Roles(UserRole.Admin)
@Controller('admin/publishers')
export class AdminPublishersController {
  constructor(
    private readonly service: AdminTaxonomyService,
    private readonly audit: AuditService,
  ) {}

  @Get()
  @ApiOperation({ summary: 'Danh sách nhà xuất bản', description: 'Lọc `q`; sort `name`/`created`.' })
  @ApiPaged(AdminPublisherRowDto, 'Trang nhà xuất bản')
  @ApiErrors(E.unauthorized(), E.forbidden(), E.validation({}))
  list(@Query() query: TaxonomyQueryDto) {
    return this.service.listPublishers(query);
  }

  @Get(':id')
  @idParam('nhà xuất bản')
  @ApiOperation({ summary: 'Chi tiết nhà xuất bản' })
  @ApiData(AdminPublisherRowDto, { description: 'Nhà xuất bản' })
  @crudErrors('nhà xuất bản')
  detail(@Param('id', uuidPipe) id: string) {
    return this.service.publisherDetail(id);
  }

  @Post()
  @ApiOperation({ summary: 'Tạo nhà xuất bản', description: 'Ghi `audit_logs` (`publisher.create`).' })
  @ApiData(AdminPublisherRowDto, { status: 201, description: 'Nhà xuất bản vừa tạo' })
  @ApiErrors(E.unauthorized(), E.forbidden(), E.conflict('Slug đã tồn tại'), E.validation({}))
  async create(@CurrentUser() admin: AuthUser, @Body() dto: SavePublisherDto, @Req() req: Request) {
    const id = await this.service.createPublisher(dto);
    await this.audit.log({
      adminId: admin.id,
      action: 'publisher.create',
      entityType: 'publisher',
      entityId: id,
      newValues: { name: dto.name },
      req,
    });
    return this.service.publisherDetail(id);
  }

  @Put(':id')
  @idParam('nhà xuất bản')
  @ApiOperation({ summary: 'Cập nhật nhà xuất bản', description: 'Ghi `audit_logs` (`publisher.update`).' })
  @ApiData(AdminPublisherRowDto, { description: 'Nhà xuất bản sau khi sửa' })
  @ApiErrors(
    E.unauthorized(),
    E.forbidden(),
    E.notFound('nhà xuất bản'),
    E.conflict('Slug đã tồn tại'),
    E.validation({}),
  )
  async update(
    @CurrentUser() admin: AuthUser,
    @Param('id', uuidPipe) id: string,
    @Body() dto: SavePublisherDto,
    @Req() req: Request,
  ) {
    await this.service.updatePublisher(id, dto);
    await this.audit.log({
      adminId: admin.id,
      action: 'publisher.update',
      entityType: 'publisher',
      entityId: id,
      newValues: { name: dto.name },
      req,
    });
    return this.service.publisherDetail(id);
  }

  @Delete(':id')
  @idParam('nhà xuất bản')
  @ApiOperation({
    summary: 'Xóa nhà xuất bản',
    description: 'Còn sách thì trả 409. Ghi `audit_logs` (`publisher.delete`).',
  })
  @ApiData(null, { description: 'Đã xóa' })
  @ApiErrors(
    E.unauthorized(),
    E.forbidden(),
    E.notFound('nhà xuất bản'),
    E.conflict('Nhà xuất bản còn sách'),
    E.validation({}),
  )
  async remove(@CurrentUser() admin: AuthUser, @Param('id', uuidPipe) id: string, @Req() req: Request) {
    await this.service.deletePublisher(id);
    await this.audit.log({
      adminId: admin.id,
      action: 'publisher.delete',
      entityType: 'publisher',
      entityId: id,
      req,
    });
    return { message: 'Đã xóa nhà xuất bản' };
  }
}

/** Dữ liệu dropdown cho form Add/Edit Book. */
@ApiTags('Admin / Books')
@ApiAuth()
@Roles(UserRole.Admin)
@Controller('admin/lookups')
export class AdminLookupsController {
  constructor(private readonly service: AdminTaxonomyService) {}

  @Get()
  @ApiOperation({
    summary: 'Dữ liệu cho các dropdown (Category, Author, Publisher, trạng thái sách)',
  })
  @ApiData(AdminLookupsDto, { description: 'Danh sách rút gọn cho dropdown' })
  @ApiErrors(E.unauthorized(), E.forbidden())
  lookups() {
    return this.service.lookups();
  }
}
