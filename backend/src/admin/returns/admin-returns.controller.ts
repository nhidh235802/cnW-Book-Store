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
  AdminReturnDetailDto,
  AdminReturnQueryDto,
  AdminReturnRowDto,
  AdminReturnStatsDto,
  ReturnDecisionDto,
} from './admin-returns.dto';
import { AdminReturnsService } from './admin-returns.service';

const uuidPipe = new ParseIdPipe({ errorHttpStatusCode: 422 });
const idParam = () => ApiParam({ name: 'id', format: 'uuid', description: 'Id yêu cầu trả hàng' });

/** A07 Quản lý yêu cầu trả hàng. */
@ApiTags('Admin / Returns')
@ApiAuth()
@Roles(UserRole.Admin)
@Controller('admin/return-requests')
export class AdminReturnsController {
  constructor(
    private readonly service: AdminReturnsService,
    private readonly audit: AuditService,
  ) {}

  @Get()
  @ApiOperation({
    summary: 'Danh sách yêu cầu trả hàng',
    description: 'Lọc `status`, `q` (mã đơn); sort `created`.',
  })
  @ApiPaged(AdminReturnRowDto, 'Trang yêu cầu trả hàng')
  @ApiErrors(E.unauthorized(), E.forbidden(), E.validation({}))
  list(@Query() query: AdminReturnQueryDto) {
    return this.service.list(query);
  }

  @Get('stats')
  @ApiOperation({ summary: 'Số yêu cầu theo trạng thái' })
  @ApiData(AdminReturnStatsDto, { description: 'Đếm theo trạng thái' })
  @ApiErrors(E.unauthorized(), E.forbidden())
  stats() {
    return this.service.stats();
  }

  @Get(':id')
  @idParam()
  @ApiOperation({ summary: 'Chi tiết yêu cầu trả hàng' })
  @ApiData(AdminReturnDetailDto, { description: 'Yêu cầu trả hàng' })
  @ApiErrors(E.unauthorized(), E.forbidden(), E.notFound('yêu cầu trả hàng'), E.validation({}))
  detail(@Param('id', uuidPipe) id: string) {
    return this.service.detail(id);
  }

  @Patch(':id/decision')
  @idParam()
  @ApiOperation({
    summary: 'Duyệt / từ chối yêu cầu trả hàng',
    description: [
      'Chỉ xử lý khi đang `requested`.',
      '`approve`: đơn `delivered → returned`, cộng lại tồn kho từng sách (ghi `stock_movements type=return`), tính `refundAmount = subtotal - discountAmount` (không hoàn phí ship). Khách tự điền STK nhận hoàn tiền sau đó (ngoài phạm vi admin).',
      '`reject`: `adminNote` bắt buộc; kết thúc yêu cầu.',
      'Sau khi quyết định, gửi mail `return-decision` cho khách. Ghi `audit_logs` (`return.approve`/`return.reject`).',
    ].join('\n'),
  })
  @ApiData(AdminReturnDetailDto, { description: 'Yêu cầu sau khi xử lý' })
  @ApiErrors(
    E.unauthorized(),
    E.forbidden(),
    E.notFound('yêu cầu trả hàng'),
    E.validation({}),
    E.conflict('Yêu cầu đã được xử lý hoặc đơn không còn delivered'),
  )
  async decide(
    @CurrentUser() admin: AuthUser,
    @Param('id', uuidPipe) id: string,
    @Body() dto: ReturnDecisionDto,
    @Req() req: Request,
  ) {
    const before = await this.service.detail(id);
    const after = await this.service.decide(id, dto, admin.id);
    await this.audit.log({
      adminId: admin.id,
      action: dto.decision === 'approve' ? 'return.approve' : 'return.reject',
      entityType: 'return_request',
      entityId: id,
      oldValues: { status: before.status },
      newValues: { status: after.status, adminNote: dto.adminNote ?? null },
      req,
    });
    return after;
  }
}
