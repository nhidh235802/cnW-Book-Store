import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Req,
} from '@nestjs/common';
import { ApiOperation, ApiParam, ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';
import { AuditService } from '../audit/audit.service';
import {
  CurrentUser,
  type AuthUser,
} from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { PageQueryDto } from '../common/dto/page.dto';
import {
  ApiAuth,
  ApiData,
  ApiErrors,
  ApiPaged,
  E,
} from '../common/swagger/api-docs';
import { UserRole } from '../entities';
import {
  AdminContactQueryDto,
  ContactMessageResponseDto,
  ContactStatsDto,
  DeleteResponseDto,
  ReplyContactDto,
  SaveStaticPageDto,
  StaticPageResponseDto,
  UpdateContactStatusDto,
  UpdateStaticPageDto,
} from './content.dto';
import { ContentService } from './content.service';

const uuidPipe = new ParseUUIDPipe({ errorHttpStatusCode: 422 });
const idDoc = (name = 'id') => ApiParam({ name, format: 'uuid' });

@ApiTags('Admin / Content')
@ApiAuth()
@Roles(UserRole.Admin)
@Controller('admin')
export class AdminContentController {
  constructor(
    private readonly service: ContentService,
    private readonly audit: AuditService,
  ) {}

  @Get('pages')
  @ApiOperation({ summary: 'Danh sách trang tĩnh' })
  @ApiPaged(StaticPageResponseDto, 'Trang tĩnh')
  @ApiErrors(E.unauthorized(), E.forbidden(), E.validation())
  pages(@Query() query: PageQueryDto) {
    return this.service.adminPages(query.page, query.limit);
  }

  @Post('pages')
  @ApiOperation({ summary: 'Tạo trang tĩnh' })
  @ApiData(StaticPageResponseDto, { status: 201, description: 'Trang mới' })
  @ApiErrors(
    E.unauthorized(),
    E.forbidden(),
    E.validation(),
    E.conflict('Slug đã tồn tại'),
  )
  async createPage(
    @Body() dto: SaveStaticPageDto,
    @CurrentUser() admin: AuthUser,
    @Req() req: Request,
  ) {
    const page = await this.service.createPage(dto, admin.id);
    await this.audit.log({
      adminId: admin.id,
      action: 'static_page.create',
      entityType: 'static_page',
      entityId: page.id,
      newValues: { slug: page.slug, title: page.title },
      req,
    });
    return page;
  }

  @Get('pages/:id')
  @idDoc()
  @ApiOperation({ summary: 'Chi tiết trang tĩnh' })
  @ApiData(StaticPageResponseDto, { description: 'Trang tĩnh' })
  @ApiErrors(E.unauthorized(), E.forbidden(), E.notFound('trang'))
  page(@Param('id', uuidPipe) id: string) {
    return this.service.adminPage(id);
  }

  @Patch('pages/:id')
  @idDoc()
  @ApiOperation({ summary: 'Cập nhật trang tĩnh' })
  @ApiData(StaticPageResponseDto, { description: 'Trang đã cập nhật' })
  @ApiErrors(
    E.unauthorized(),
    E.forbidden(),
    E.notFound('trang'),
    E.validation(),
    E.conflict('Slug đã tồn tại'),
  )
  async updatePage(
    @Param('id', uuidPipe) id: string,
    @Body() dto: UpdateStaticPageDto,
    @CurrentUser() admin: AuthUser,
    @Req() req: Request,
  ) {
    const before = await this.service.adminPage(id);
    const page = await this.service.updatePage(id, dto, admin.id);
    await this.audit.log({
      adminId: admin.id,
      action: 'static_page.update',
      entityType: 'static_page',
      entityId: id,
      oldValues: { slug: before.slug, title: before.title },
      newValues: { slug: page.slug, title: page.title },
      req,
    });
    return page;
  }

  @Delete('pages/:id')
  @idDoc()
  @ApiOperation({ summary: 'Xóa trang tĩnh' })
  @ApiData(DeleteResponseDto, { description: 'Đã xóa trang tĩnh' })
  @ApiErrors(E.unauthorized(), E.forbidden(), E.notFound('trang'))
  async deletePage(
    @Param('id', uuidPipe) id: string,
    @CurrentUser() admin: AuthUser,
    @Req() req: Request,
  ) {
    const before = await this.service.adminPage(id);
    const result = await this.service.deletePage(id);
    await this.audit.log({
      adminId: admin.id,
      action: 'static_page.delete',
      entityType: 'static_page',
      entityId: id,
      oldValues: { slug: before.slug, title: before.title },
      req,
    });
    return result;
  }

  @Get('contact-messages')
  @ApiOperation({ summary: 'Danh sách tin liên hệ' })
  @ApiPaged(ContactMessageResponseDto, 'Tin liên hệ')
  @ApiErrors(E.unauthorized(), E.forbidden(), E.validation())
  contacts(@Query() query: AdminContactQueryDto) {
    return this.service.adminContacts(query);
  }

  @Get('contact-messages/stats')
  @ApiOperation({ summary: 'Số tin liên hệ theo trạng thái' })
  @ApiData(ContactStatsDto, { description: 'Thống kê tin liên hệ' })
  @ApiErrors(E.unauthorized(), E.forbidden())
  contactStats() {
    return this.service.contactStats();
  }

  @Get('contact-messages/:id')
  @idDoc()
  @ApiOperation({ summary: 'Chi tiết tin liên hệ' })
  @ApiData(ContactMessageResponseDto, { description: 'Tin liên hệ' })
  @ApiErrors(E.unauthorized(), E.forbidden(), E.notFound('liên hệ'))
  contact(@Param('id', uuidPipe) id: string) {
    return this.service.adminContact(id);
  }

  @Patch('contact-messages/:id/status')
  @idDoc()
  @ApiOperation({
    summary: 'Cập nhật trạng thái xử lý tin liên hệ',
    description:
      'Tin đã trả lời chỉ nhận `replied|closed`; tin chưa trả lời chỉ nhận `new|in_progress|closed`.',
  })
  @ApiData(ContactMessageResponseDto, {
    description: 'Tin liên hệ đã cập nhật',
  })
  @ApiErrors(
    E.unauthorized(),
    E.forbidden(),
    E.notFound('liên hệ'),
    E.validation(),
  )
  async contactStatus(
    @Param('id', uuidPipe) id: string,
    @Body() dto: UpdateContactStatusDto,
    @CurrentUser() admin: AuthUser,
    @Req() req: Request,
  ) {
    const { previousStatus, contact } = await this.service.updateContactStatus(
      id,
      dto,
    );
    await this.audit.log({
      adminId: admin.id,
      action: 'contact.status_update',
      entityType: 'contact_message',
      entityId: id,
      oldValues: { status: previousStatus },
      newValues: { status: contact.status },
      req,
    });
    return contact;
  }

  @Post('contact-messages/:id/reply')
  @idDoc()
  @ApiOperation({
    summary: 'Trả lời tin liên hệ trong hệ thống',
    description:
      'Phản hồi lưu trong tài khoản người gửi hoặc trang tra cứu của Guest; không gửi email.',
  })
  @ApiData(ContactMessageResponseDto, {
    description: 'Tin liên hệ đã được phản hồi',
  })
  @ApiErrors(
    E.unauthorized(),
    E.forbidden(),
    E.notFound('liên hệ'),
    E.validation(),
    E.conflict('Liên hệ đã đóng'),
  )
  async reply(
    @Param('id', uuidPipe) id: string,
    @Body() dto: ReplyContactDto,
    @CurrentUser() admin: AuthUser,
    @Req() req: Request,
  ) {
    const { previousStatus, contact } = await this.service.replyContact(
      id,
      dto,
      admin.id,
    );
    await this.audit.log({
      adminId: admin.id,
      action: 'contact.reply',
      entityType: 'contact_message',
      entityId: id,
      oldValues: { status: previousStatus },
      newValues: { status: contact.status, repliedAt: contact.repliedAt },
      req,
    });
    return contact;
  }
}
