import { Body, Controller, Get, Param, Patch, Query, Req } from '@nestjs/common';
import { ApiOperation, ApiParam, ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';
import { AuditService } from '../../audit/audit.service';
import { CurrentUser, type AuthUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { ParseIdPipe } from '../../common/ids';
import { ApiAuth, ApiData, ApiErrors, ApiPaged, E } from '../../common/swagger/api-docs';
import { UserRole } from '../../entities';
import {
  AdminComplaintDetailDto,
  AdminComplaintQueryDto,
  AdminComplaintRowDto,
  ComplaintStatsDto,
  UpdateComplaintStatusDto,
} from './admin-complaints.dto';
import { AdminComplaintsService } from './admin-complaints.service';

const uuidPipe = new ParseIdPipe({ errorHttpStatusCode: 422 });
const idParam = () => ApiParam({ name: 'id', format: 'uuid', description: 'Id khiếu nại' });

/** A06 Quản lý khiếu nại. */
@ApiTags('Admin / Complaints')
@ApiAuth()
@Roles(UserRole.Admin)
@Controller('admin/complaints')
export class AdminComplaintsController {
  constructor(
    private readonly service: AdminComplaintsService,
    private readonly audit: AuditService,
  ) {}

  @Get('stats')
  @ApiOperation({ summary: 'Số khiếu nại theo trạng thái' })
  @ApiData(ComplaintStatsDto, { description: 'Thống kê khiếu nại' })
  @ApiErrors(E.unauthorized(), E.forbidden())
  stats() {
    return this.service.stats();
  }

  @Get()
  @ApiOperation({
    summary: 'Danh sách khiếu nại',
    description: 'Lọc `status`, `type`, `q` (mã/chủ đề/email); sort `created`.',
  })
  @ApiPaged(AdminComplaintRowDto, 'Trang khiếu nại')
  @ApiErrors(E.unauthorized(), E.forbidden(), E.validation({}))
  list(@Query() query: AdminComplaintQueryDto) {
    return this.service.list(query);
  }

  @Get(':id')
  @idParam()
  @ApiOperation({ summary: 'Chi tiết khiếu nại' })
  @ApiData(AdminComplaintDetailDto, { description: 'Khiếu nại' })
  @ApiErrors(E.unauthorized(), E.forbidden(), E.notFound('khiếu nại'), E.validation({}))
  detail(@Param('id', uuidPipe) id: string) {
    return this.service.detail(id);
  }

  @Patch(':id/status')
  @idParam()
  @ApiOperation({
    summary: 'Cập nhật trạng thái khiếu nại',
    description:
      'Luồng: `new→in_progress|resolved|rejected`, `in_progress→resolved|rejected`; `resolved`/`rejected` là trạng thái cuối. `resolutionNote` bắt buộc khi `resolved|rejected`. Sau khi hoàn tất/từ chối, gửi mail `complaint-reply` cho khách. Ghi `audit_logs` (`complaint.status_change`).',
  })
  @ApiData(AdminComplaintDetailDto, { description: 'Khiếu nại sau khi đổi trạng thái' })
  @ApiErrors(
    E.unauthorized(),
    E.forbidden(),
    E.notFound('khiếu nại'),
    E.validation({}),
    E.conflict('Khiếu nại vừa được người khác xử lý'),
  )
  async setStatus(
    @CurrentUser() admin: AuthUser,
    @Param('id', uuidPipe) id: string,
    @Body() dto: UpdateComplaintStatusDto,
    @Req() req: Request,
  ) {
    const { previousStatus, complaint } = await this.service.setStatus(id, dto);
    await this.audit.log({
      adminId: admin.id,
      action: 'complaint.status_change',
      entityType: 'complaint',
      entityId: id,
      oldValues: { status: previousStatus },
      newValues: { status: complaint.status, resolutionNote: dto.resolutionNote ?? null },
      req,
    });
    return complaint;
  }
}
