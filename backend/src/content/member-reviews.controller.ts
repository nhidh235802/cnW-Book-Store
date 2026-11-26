import { Body, Controller, Param, Post } from '@nestjs/common';
import { ApiOperation, ApiParam, ApiTags } from '@nestjs/swagger';
import {
  CurrentUser,
  type AuthUser,
} from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { ApiAuth, ApiData, ApiErrors, E } from '../common/swagger/api-docs';
import { UserRole } from '../entities';
import { ContentService } from './content.service';
import { ReviewCreatedResponseDto, WriteReviewDto } from './review.dto';

@ApiTags('Member / Reviews')
@ApiAuth()
@Roles(UserRole.User)
@Controller('books')
export class MemberReviewsController {
  constructor(private readonly service: ContentService) {}

  @Post(':slug/reviews')
  @ApiParam({ name: 'slug' })
  @ApiOperation({
    summary: 'Viết cảm nhận/đánh giá sách',
    description:
      'Mỗi thành viên chỉ gửi một review cho mỗi sách. Review chờ Admin duyệt; không hỗ trợ sửa hoặc xóa. Không bắt buộc đã mua hàng.',
  })
  @ApiData(ReviewCreatedResponseDto, {
    status: 201,
    description: 'Review đã gửi, đang chờ duyệt',
  })
  @ApiErrors(
    E.unauthorized(),
    E.notFound('sách'),
    E.conflict('Đã gửi review cho sách này'),
    E.validation(),
  )
  create(
    @Param('slug') slug: string,
    @Body() dto: WriteReviewDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.service.createReview(slug, dto, user.id);
  }
}
