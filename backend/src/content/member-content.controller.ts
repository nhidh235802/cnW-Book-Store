import {
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
} from '@nestjs/common';
import { ApiOperation, ApiParam, ApiTags } from '@nestjs/swagger';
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
  ContactMessageResponseDto,
  SavedActionResponseDto,
  SavedArticleResponseDto,
} from './content.dto';
import { ContentService } from './content.service';

@ApiTags('Member / Content')
@ApiAuth()
@Roles(UserRole.User)
@Controller('me')
export class MemberContentController {
  constructor(private readonly service: ContentService) {}

  @Get('saved-articles')
  @ApiOperation({ summary: 'Danh sách blog đã lưu' })
  @ApiPaged(SavedArticleResponseDto, 'Bài viết đã lưu')
  @ApiErrors(E.unauthorized(), E.validation())
  savedArticles(@CurrentUser() user: AuthUser, @Query() query: PageQueryDto) {
    return this.service.savedArticles(user.id, query.page, query.limit);
  }

  @Get('saved-articles/:postId')
  @ApiParam({ name: 'postId', format: 'uuid' })
  @ApiOperation({ summary: 'Bài blog này đã được lưu chưa' })
  @ApiData(SavedActionResponseDto, { description: 'Trạng thái lưu' })
  @ApiErrors(E.unauthorized(), E.validation())
  savedState(
    @CurrentUser() user: AuthUser,
    @Param('postId', new ParseUUIDPipe({ errorHttpStatusCode: 422 }))
    postId: string,
  ) {
    return this.service.savedState(user.id, postId);
  }

  @Post('saved-articles/:postId')
  @ApiParam({ name: 'postId', format: 'uuid' })
  @ApiOperation({ summary: 'Lưu bài blog' })
  @ApiData(SavedActionResponseDto, {
    status: 201,
    description: 'Đã lưu bài viết',
  })
  @ApiErrors(E.unauthorized(), E.notFound('bài viết'))
  saveArticle(
    @CurrentUser() user: AuthUser,
    @Param('postId', new ParseUUIDPipe({ errorHttpStatusCode: 422 }))
    postId: string,
  ) {
    return this.service.saveArticle(user.id, postId);
  }

  @Delete('saved-articles/:postId')
  @ApiParam({ name: 'postId', format: 'uuid' })
  @ApiOperation({ summary: 'Bỏ lưu bài blog' })
  @ApiData(SavedActionResponseDto, { description: 'Đã bỏ lưu bài viết' })
  @ApiErrors(E.unauthorized(), E.notFound('bài viết đã lưu'))
  unsaveArticle(
    @CurrentUser() user: AuthUser,
    @Param('postId', new ParseUUIDPipe({ errorHttpStatusCode: 422 }))
    postId: string,
  ) {
    return this.service.unsaveArticle(user.id, postId);
  }

  @Get('contact-messages')
  @ApiOperation({
    summary: 'Danh sách tin liên hệ đã gửi và phản hồi của admin',
  })
  @ApiPaged(ContactMessageResponseDto, 'Tin liên hệ của thành viên')
  @ApiErrors(E.unauthorized(), E.validation())
  myContacts(@CurrentUser() user: AuthUser, @Query() query: PageQueryDto) {
    return this.service.myContacts(user.id, query.page, query.limit);
  }

  @Get('contact-messages/:id')
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOperation({ summary: 'Chi tiết tin liên hệ và phản hồi của admin' })
  @ApiData(ContactMessageResponseDto, { description: 'Tin liên hệ' })
  @ApiErrors(E.unauthorized(), E.notFound('liên hệ'))
  myContact(
    @CurrentUser() user: AuthUser,
    @Param('id', new ParseUUIDPipe({ errorHttpStatusCode: 422 })) id: string,
  ) {
    return this.service.myContact(user.id, id);
  }
}
