import {
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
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
import { ContactMessageResponseDto } from './content.dto';
import { ContentService } from './content.service';

@ApiTags('Member / Content')
@ApiAuth()
@Roles(UserRole.User)
@Controller('me')
export class MemberContentController {
  constructor(private readonly service: ContentService) {}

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
