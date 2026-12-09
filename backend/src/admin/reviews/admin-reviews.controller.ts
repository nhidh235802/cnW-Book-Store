import { Controller, Get, Param, ParseUUIDPipe, Query } from '@nestjs/common';
import { ApiOperation, ApiParam, ApiTags } from '@nestjs/swagger';
import { Roles } from '../../common/decorators/roles.decorator';
import { ApiAuth, ApiData, ApiErrors, ApiPaged, E } from '../../common/swagger/api-docs';
import { UserRole } from '../../entities';
import { AdminReviewQueryDto, AdminReviewRowDto, ReviewStatsDto } from './admin-reviews.dto';
import { AdminReviewsService } from './admin-reviews.service';

@ApiTags('Admin / Reviews')
@ApiAuth()
@Roles(UserRole.Admin)
@Controller('admin/reviews')
export class AdminReviewsController {
  constructor(private readonly service: AdminReviewsService) {}

  @Get('stats')
  @ApiOperation({ summary: 'Tổng số đánh giá' })
  @ApiData(ReviewStatsDto, { description: 'Thống kê đánh giá' })
  @ApiErrors(E.unauthorized(), E.forbidden())
  stats() {
    return this.service.stats();
  }

  @Get()
  @ApiOperation({ summary: 'Danh sách đánh giá', description: 'Lọc `rating` (1-5), `bookId`, `q`; sort `created`/`rating`.' })
  @ApiPaged(AdminReviewRowDto, 'Trang đánh giá')
  @ApiErrors(E.unauthorized(), E.forbidden(), E.validation({}))
  list(@Query() query: AdminReviewQueryDto) {
    return this.service.list(query);
  }

  @Get(':id')
  @ApiParam({ name: 'id', format: 'uuid', description: 'Id đánh giá' })
  @ApiOperation({ summary: 'Chi tiết một đánh giá' })
  @ApiData(AdminReviewRowDto, { description: 'Đánh giá' })
  @ApiErrors(E.unauthorized(), E.forbidden(), E.notFound('đánh giá'), E.validation({}))
  detail(@Param('id', new ParseUUIDPipe({ errorHttpStatusCode: 422 })) id: string) {
    return this.service.detail(id);
  }
}