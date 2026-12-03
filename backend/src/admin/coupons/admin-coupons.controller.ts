import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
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
  AdminCouponQueryDto,
  AdminCouponRowDto,
  CouponStatsDto,
  SaveCouponDto,
  UpdateCouponStatusDto,
} from './admin-coupons.dto';
import { AdminCouponsService } from './admin-coupons.service';

const uuidPipe = new ParseUUIDPipe({ errorHttpStatusCode: 422 });
const idParam = () => ApiParam({ name: 'id', format: 'uuid', description: 'Id coupon' });

/** A02 Quản lý mã giảm giá. */
@ApiTags('Admin / Coupons')
@ApiAuth()
@Roles(UserRole.Admin)
@Controller('admin/coupons')
export class AdminCouponsController {
  constructor(
    private readonly service: AdminCouponsService,
    private readonly audit: AuditService,
  ) {}

  @Get('stats')
  @ApiOperation({ summary: 'Số coupon theo trạng thái dẫn xuất' })
  @ApiData(CouponStatsDto, { description: 'Thống kê coupon' })
  @ApiErrors(E.unauthorized(), E.forbidden())
  stats() {
    return this.service.stats();
  }

  @Get()
  @ApiOperation({
    summary: 'Danh sách coupon',
    description:
      'Lọc `q` (mã hoặc mô tả), `state` (active/scheduled/expired/disabled — dẫn xuất từ isActive/startsAt/endsAt), `discountType`; sort `created`/`updated`/`code`/`starts`/`ends`/`used`.',
  })
  @ApiPaged(AdminCouponRowDto, 'Trang coupon')
  @ApiErrors(E.unauthorized(), E.forbidden(), E.validation({}))
  list(@Query() query: AdminCouponQueryDto) {
    return this.service.list(query);
  }

  @Get(':id')
  @idParam()
  @ApiOperation({ summary: 'Chi tiết coupon' })
  @ApiData(AdminCouponRowDto, { description: 'Coupon' })
  @ApiErrors(E.unauthorized(), E.forbidden(), E.notFound('coupon'), E.validation({}))
  detail(@Param('id', uuidPipe) id: string) {
    return this.service.detail(id);
  }

  @Post()
  @ApiOperation({
    summary: 'Tạo coupon',
    description:
      '`code` tự in hoa. `maxDiscount` chỉ dùng với `discountType=percent`. `endsAt` phải sau `startsAt`. Ghi `audit_logs` (`coupon.create`).',
  })
  @ApiData(AdminCouponRowDto, { status: 201, description: 'Coupon vừa tạo' })
  @ApiErrors(E.unauthorized(), E.forbidden(), E.conflict('Mã coupon đã tồn tại'), E.validation({}))
  async create(@CurrentUser() admin: AuthUser, @Body() dto: SaveCouponDto, @Req() req: Request) {
    const id = await this.service.create(dto, admin.id);
    await this.audit.log({
      adminId: admin.id,
      action: 'coupon.create',
      entityType: 'coupon',
      entityId: id,
      newValues: { code: dto.code },
      req,
    });
    return this.service.detail(id);
  }

  @Put(':id')
  @idParam()
  @ApiOperation({
    summary: 'Cập nhật coupon (gửi đủ toàn bộ trường như POST)',
    description:
      'Nếu `usedCount > 0`: cấm đổi `code`/`discountType`/`discountValue` (409). `usageLimit` mới phải ≥ `usedCount` hiện tại. Ghi `audit_logs` (`coupon.update`).',
  })
  @ApiData(AdminCouponRowDto, { description: 'Coupon sau khi sửa' })
  @ApiErrors(
    E.unauthorized(),
    E.forbidden(),
    E.notFound('coupon'),
    E.conflict('Mã coupon đã tồn tại / Coupon đã có lượt dùng, không đổi được code/loại/giá trị giảm'),
    E.validation({}),
  )
  async update(
    @CurrentUser() admin: AuthUser,
    @Param('id', uuidPipe) id: string,
    @Body() dto: SaveCouponDto,
    @Req() req: Request,
  ) {
    const before = await this.service.update(id, dto);
    const after = await this.service.detail(id);
    await this.audit.log({
      adminId: admin.id,
      action: 'coupon.update',
      entityType: 'coupon',
      entityId: id,
      oldValues: before,
      newValues: after,
      req,
    });
    return after;
  }

  @Patch(':id/status')
  @idParam()
  @ApiOperation({ summary: 'Bật / tắt coupon', description: 'Ghi `audit_logs` (`coupon.toggle`).' })
  @ApiData(AdminCouponRowDto, { description: 'Coupon sau khi đổi trạng thái' })
  @ApiErrors(E.unauthorized(), E.forbidden(), E.notFound('coupon'), E.validation({}))
  async setStatus(
    @CurrentUser() admin: AuthUser,
    @Param('id', uuidPipe) id: string,
    @Body() dto: UpdateCouponStatusDto,
    @Req() req: Request,
  ) {
    const { previousIsActive } = await this.service.setStatus(id, dto.isActive);
    await this.audit.log({
      adminId: admin.id,
      action: 'coupon.toggle',
      entityType: 'coupon',
      entityId: id,
      oldValues: { isActive: previousIsActive },
      newValues: { isActive: dto.isActive },
      req,
    });
    return this.service.detail(id);
  }

  @Delete(':id')
  @idParam()
  @ApiOperation({
    summary: 'Xóa coupon',
    description: 'Chỉ xóa khi coupon chưa từng được dùng (`usedCount = 0` và không có đơn / `coupon_usages` nào tham chiếu, kể cả lượt đã hoàn do đơn banking tự hủy), ngược lại 409; muốn ngừng dùng thì tắt qua `PATCH :id/status`. Ghi `audit_logs` (`coupon.delete`).',
  })
  @ApiData(null, { description: 'Đã xóa' })
  @ApiErrors(
    E.unauthorized(),
    E.forbidden(),
    E.notFound('coupon'),
    E.conflict('Coupon đã có lượt dùng, không xóa được'),
    E.validation({}),
  )
  async remove(@CurrentUser() admin: AuthUser, @Param('id', uuidPipe) id: string, @Req() req: Request) {
    const before = await this.service.remove(id);
    await this.audit.log({
      adminId: admin.id,
      action: 'coupon.delete',
      entityType: 'coupon',
      entityId: id,
      oldValues: before,
      req,
    });
    return { message: 'Đã xóa coupon' };
  }
}
