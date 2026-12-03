import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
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
  AdminReviewQueryDto,
  AdminReviewRowDto,
  BulkActionResultDto,
  BulkReviewActionDto,
  ReviewStatsDto,
  UpdateReviewStatusDto,
} from './admin-reviews.dto';
import { AdminReviewsService } from './admin-reviews.service';

const uuidPipe = new ParseUUIDPipe({ errorHttpStatusCode: 422 });
const idParam = () => ApiParam({ name: 'id', format: 'uuid', description: 'Id đánh giá' });

/** A05 Quản lý đánh giá sách. */
@ApiTags('Admin / Reviews')
@ApiAuth()
@Roles(UserRole.Admin)
@Controller('admin/reviews')
export class AdminReviewsController {
  constructor(
    private readonly service: AdminReviewsService,
    private readonly audit: AuditService,
  ) {}

  @Get('stats')
  @ApiOperation({ summary: 'Số đánh giá theo trạng thái' })
  @ApiData(ReviewStatsDto, { description: 'Thống kê đánh giá' })
  @ApiErrors(E.unauthorized(), E.forbidden())
  stats() {
    return this.service.stats();
  }

  @Get()
  @ApiOperation({
    summary: 'Danh sách đánh giá',
    description:
      'Lọc `status`, `rating` (1-5), `bookId`, `q` (tên sách, tiêu đề review, tên/email người viết); sort `created`/`rating`.',
  })
  @ApiPaged(AdminReviewRowDto, 'Trang đánh giá')
  @ApiErrors(E.unauthorized(), E.forbidden(), E.validation({}))
  list(@Query() query: AdminReviewQueryDto) {
    return this.service.list(query);
  }

  @Get(':id')
  @idParam()
  @ApiOperation({ summary: 'Chi tiết một đánh giá' })
  @ApiData(AdminReviewRowDto, { description: 'Đánh giá' })
  @ApiErrors(E.unauthorized(), E.forbidden(), E.notFound('đánh giá'), E.validation({}))
  detail(@Param('id', uuidPipe) id: string) {
    return this.service.detail(id);
  }

  @Patch(':id/status')
  @idParam()
  @ApiOperation({
    summary: 'Duyệt / từ chối đánh giá',
    description:
      '`rejectReason` bắt buộc khi `status = rejected`. Không cho đặt lại trạng thái đang có. Trigger DB tự tính lại `rating_avg`/`rating_count` của sách. Từ chối gửi mail `review-rejected` cho tác giả. Ghi `audit_logs` (`review.approve`/`review.reject`).',
  })
  @ApiData(AdminReviewRowDto, { description: 'Đánh giá sau khi đổi trạng thái' })
  @ApiErrors(
    E.unauthorized(),
    E.forbidden(),
    E.notFound('đánh giá'),
    E.validation({}),
    E.conflict('Đánh giá vừa được người khác xử lý'),
  )
  async setStatus(
    @CurrentUser() admin: AuthUser,
    @Param('id', uuidPipe) id: string,
    @Body() dto: UpdateReviewStatusDto,
    @Req() req: Request,
  ) {
    const { previousStatus, review } = await this.service.setStatus(id, dto, admin.id);
    await this.audit.log({
      adminId: admin.id,
      action: dto.status === 'approved' ? 'review.approve' : 'review.reject',
      entityType: 'review',
      entityId: id,
      oldValues: { status: previousStatus },
      newValues: { status: review.status, rejectReason: review.rejectReason },
      req,
    });
    return review;
  }

  @Post('bulk-action')
  @HttpCode(200)
  @ApiOperation({
    summary: 'Duyệt / từ chối hàng loạt',
    description: 'Trả 200 kể cả khi một số id lỗi — xem mảng `failed`. Ghi `audit_logs` (`review.bulk_action`).',
  })
  @ApiData(BulkActionResultDto, { description: 'Kết quả từng phần' })
  @ApiErrors(E.unauthorized(), E.forbidden(), E.validation({}))
  async bulkAction(
    @CurrentUser() admin: AuthUser,
    @Body() dto: BulkReviewActionDto,
    @Req() req: Request,
  ) {
    const result = await this.service.bulkAction(dto, admin.id);
    await this.audit.log({
      adminId: admin.id,
      action: 'review.bulk_action',
      entityType: 'review',
      newValues: { action: dto.action, ids: dto.ids, failed: result.failed },
      req,
    });
    return result;
  }
}
