import { Controller, Get, Post, Body, Param, HttpCode, HttpStatus } from '@nestjs/common';
import { ApiOperation, ApiParam, ApiTags } from '@nestjs/swagger';
import { Public } from '../common/decorators/public.decorator';
import {
  CurrentUser,
  type AuthUser,
} from '../common/decorators/current-user.decorator';
import { OptionalAuth } from '../common/decorators/optional-auth.decorator';
import { ApiData, ApiErrors, ApiPaged, E } from '../common/swagger/api-docs';
import { ContactCreatedResponseDto,
  ContactMessageDto,
  ContactMessageResponseDto,
  ContactTrackDto,
  NewsletterResponseDto,
  StaticPageResponseDto,
  SubscribeNewsletterDto,
  UnsubscribeNewsletterDto,
} from './content.dto';
import { ContentService } from './content.service';

@ApiTags('Content')
@Controller()
export class ContentController {
  constructor(private readonly service: ContentService) {}

  @Public()
  @Get('pages/:slug')
  @ApiParam({ name: 'slug' })
  @ApiOperation({ summary: 'Trang tĩnh (About, FAQ, chính sách)' })
  @ApiData(StaticPageResponseDto, { description: 'Trang tĩnh' })
  @ApiErrors(E.notFound('trang'))
  page(@Param('slug') slug: string) {
    return this.service.publicPage(slug);
  }
}

@ApiTags('Contact')
@OptionalAuth()
@Controller('contact')
export class ContactController {
  constructor(private readonly service: ContentService) {}

  @Post()
  @ApiOperation({
    summary: 'Gửi form liên hệ',
    description:
      'Khách nhận accessToken để tra cứu phản hồi; thành viên xem trong tài khoản.',
  })
  @ApiData(ContactCreatedResponseDto, {
    status: 201,
    description: 'Đã nhận tin liên hệ',
  })
  @ApiErrors(E.validation())
  create(@Body() dto: ContactMessageDto, @CurrentUser() user?: AuthUser) {
    return this.service.createContact(dto, user?.id);
  }

  @Public()
  @Post('messages/track')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Khách xem phản hồi liên hệ bằng access token' })
  @ApiData(ContactMessageResponseDto, {
    description: 'Liên hệ và phản hồi (nếu có)',
  })
  @ApiErrors(E.unauthorized(), E.notFound('liên hệ'), E.validation())
  guestMessage(@Body() dto: ContactTrackDto) {
    return this.service.guestContact(dto.id, dto.accessToken);
  }
}

@ApiTags('Newsletter')
@Controller('newsletter')
export class NewsletterController {
  constructor(private readonly service: ContentService) {}

  @Public()
  @Post('subscribe')
  @ApiOperation({
    summary: 'Đăng ký nhận newsletter',
    description: 'Không gửi email xác nhận; trả token để hủy đăng ký sau này.',
  })
  @ApiData(NewsletterResponseDto, { status: 201, description: 'Đã đăng ký' })
  @ApiErrors(E.validation())
  subscribe(@Body() dto: SubscribeNewsletterDto) {
    return this.service.subscribe(dto.email);
  }

  @Public()
  @Post('unsubscribe')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Hủy đăng ký newsletter' })
  @ApiData(NewsletterResponseDto, { description: 'Đã hủy đăng ký' })
  @ApiErrors(E.unauthorized(), E.validation())
  unsubscribe(@Body() dto: UnsubscribeNewsletterDto) {
    return this.service.unsubscribe(dto.token);
  }
}
