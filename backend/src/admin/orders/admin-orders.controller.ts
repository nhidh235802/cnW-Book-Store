import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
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
  AdminOrderDetailDto,
  AdminOrderQueryDto,
  AdminOrderRowDto,
  OrderHistoryRowDto,
  OrderStatusCountsDto,
  UpdateOrderStatusDto,
} from './admin-orders.dto';
import { AdminOrdersService } from './admin-orders.service';

const uuidPipe = new ParseUUIDPipe({ errorHttpStatusCode: 422 });
const idParam = () => ApiParam({ name: 'id', format: 'uuid', description: 'Id đơn hàng' });

/** A03 Quản lý đơn hàng. Vận chuyển mô phỏng: admin tự chỉnh trạng thái giao hàng. */
@ApiTags('Admin / Orders')
@ApiAuth()
@Roles(UserRole.Admin)
@Controller('admin/orders')
export class AdminOrdersController {
  constructor(
    private readonly service: AdminOrdersService,
    private readonly audit: AuditService,
  ) {}

  @Get()
  @ApiOperation({
    summary: 'Danh sách đơn hàng',
    description:
      'Lọc `status`, `paymentMethod`, `q` (mã đơn / người nhận / SĐT / email), `from`/`to` (ngày tạo, giờ VN); sort `created`/`total`. `itemCount` = tổng số lượng cuốn.',
  })
  @ApiPaged(AdminOrderRowDto, 'Trang đơn hàng')
  @ApiErrors(E.unauthorized(), E.forbidden(), E.validation({}))
  list(@Query() query: AdminOrderQueryDto) {
    return this.service.list(query);
  }

  @Get('status-counts')
  @ApiOperation({
    summary: 'Bảng đếm số đơn theo từng trạng thái',
    description: 'Trả đủ 9 trạng thái, kể cả trạng thái có 0 đơn (mục 2.5 dbV2).',
  })
  @ApiData(OrderStatusCountsDto, { description: 'Số đơn theo trạng thái' })
  @ApiErrors(E.unauthorized(), E.forbidden())
  statusCounts() {
    return this.service.statusCounts();
  }

  @Get(':id')
  @idParam()
  @ApiOperation({
    summary: 'Chi tiết đơn hàng',
    description: '`unitPrice` là giá tại thời điểm đặt (snapshot), có thể khác giá sách hiện tại.',
  })
  @ApiData(AdminOrderDetailDto, { description: 'Đơn hàng' })
  @ApiErrors(E.unauthorized(), E.forbidden(), E.notFound('đơn hàng'), E.validation({}))
  detail(@Param('id', uuidPipe) id: string) {
    return this.service.detail(id);
  }

  @Get(':id/history')
  @idParam()
  @ApiOperation({ summary: 'Lịch sử thay đổi trạng thái đơn' })
  @ApiData(OrderHistoryRowDto, { isArray: true, description: 'Dòng thời gian trạng thái' })
  @ApiErrors(E.unauthorized(), E.forbidden(), E.notFound('đơn hàng'), E.validation({}))
  history(@Param('id', uuidPipe) id: string) {
    return this.service.history(id);
  }

  @Patch(':id/status')
  @idParam()
  @ApiOperation({
    summary: 'Cập nhật trạng thái đơn',
    description: [
      'Luồng hợp lệ (bảng 3.1 dbV2): `pending_confirmation→confirmed`, `confirmed→shipping`, `shipping→delivered|delivery_refused`, `delivered→completed`.',
      'Không có hủy thủ công — `cancelled` chỉ xảy ra tự động khi QR banking hết hạn; `returned` đi qua luồng duyệt trả hàng (Admin / Returns) hoặc job hệ thống.',
      'Khi `delivered`: COD chuyển `payments → success` (thu tiền), `sold_count` tăng; đơn guest chuyển tiếp `completed` ngay trong cùng transaction.',
      'Mỗi lần chuyển ghi `order_status_history`, `audit_logs` và gửi email cho khách (kể cả guest).',
    ].join('\n'),
  })
  @ApiData(AdminOrderDetailDto, { description: 'Đơn sau khi đổi trạng thái' })
  @ApiErrors(
    E.unauthorized(),
    E.forbidden(),
    E.notFound('đơn hàng'),
    E.validation({
      VALIDATION_ERROR:
        'Bước chuyển không hợp lệ với trạng thái hiện tại, hoặc đơn còn yêu cầu trả hàng đang xử lý',
    }),
  )
  async updateStatus(
    @CurrentUser() admin: AuthUser,
    @Param('id', uuidPipe) id: string,
    @Body() dto: UpdateOrderStatusDto,
    @Req() req: Request,
  ) {
    const before = await this.service.detail(id);
    const after = await this.service.updateStatus(id, dto, admin.id);
    await this.audit.log({
      adminId: admin.id,
      action: 'order.status_change',
      entityType: 'order',
      entityId: id,
      oldValues: { status: before.status },
      newValues: { status: after.status, note: dto.note ?? null },
      req,
    });
    return after;
  }
}
