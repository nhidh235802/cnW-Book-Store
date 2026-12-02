import { Body, Controller, Get, NotFoundException, Param, ParseUUIDPipe, Patch, Put, Query, Req } from '@nestjs/common';
import { ApiOperation, ApiParam, ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';
import { AuditService } from '../audit/audit.service';
import { toUserProfile } from '../auth/auth.service';
import { TokenService } from '../auth/token.service';
import { CurrentUser, type AuthUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { validationError } from '../common/errors';
import { ApiAuth, ApiData, ApiErrors, ApiPaged, E } from '../common/swagger/api-docs';
import { User, UserRole, UserStatus } from '../entities';
import { AdminCustomersService } from './admin-customers.service';
import {
  AdminCustomerQueryDto,
  AdminCustomerRowDto,
  CustomerProfileUpdateDto,
  CustomerStatusStatsDto,
} from './dto/admin-customers.dto';
import { UpdateUserStatusDto } from './dto/admin-users.dto';
import { AdminUserRowDto } from './dto/user-profile.dto';
import { UsersService } from './users.service';

const uuidPipe = new ParseUUIDPipe({ errorHttpStatusCode: 422 });
const view = (u: User) => ({ ...toUserProfile(u), lastLoginAt: u.lastLoginAt });

@ApiTags('Admin / Customers')
@ApiAuth()
@Roles(UserRole.Admin)
@Controller('admin/customers')
export class AdminCustomersAliasController {
  constructor(
    private readonly users: UsersService,
    private readonly tokens: TokenService,
    private readonly audit: AuditService,
    private readonly customers: AdminCustomersService,
  ) {}

  @Get()
  @ApiOperation({
    summary: 'Danh sách khách hàng kèm số liệu mua hàng',
    description: 'Chỉ tài khoản `user` chưa xóa. `totalSpent` chỉ tính đơn `completed`.',
  })
  @ApiPaged(AdminCustomerRowDto, 'Danh sách khách hàng')
  @ApiErrors(E.unauthorized(), E.forbidden(), E.validation({}))
  list(@Query() q: AdminCustomerQueryDto) {
    return this.customers.list(q);
  }

  // Khai báo trước `:id` để "stats" không bị coi là id.
  @Get('stats')
  @ApiOperation({ summary: 'Số khách theo trạng thái' })
  @ApiData(CustomerStatusStatsDto, { description: 'Số khách theo trạng thái' })
  @ApiErrors(E.unauthorized(), E.forbidden())
  stats() {
    return this.customers.stats();
  }

  @Get(':id')
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOperation({ summary: 'Chi tiết khách hàng' })
  @ApiData(AdminUserRowDto, { description: 'Thông tin khách hàng' })
  @ApiErrors(E.unauthorized(), E.forbidden(), E.notFound('khách hàng'))
  async detail(@Param('id', uuidPipe) id: string) { return view(await this.customer(id)); }

  @Put(':id')
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOperation({ summary: 'Sửa tên và số điện thoại khách hàng', description: 'Email, role và trạng thái không thể sửa tại endpoint này.' })
  @ApiData(AdminUserRowDto, { description: 'Khách hàng sau cập nhật' })
  @ApiErrors(E.unauthorized(), E.forbidden(), E.notFound('khách hàng'), E.validation({}))
  async update(@CurrentUser() admin: AuthUser, @Param('id', uuidPipe) id: string, @Body() dto: CustomerProfileUpdateDto, @Req() req: Request) {
    const user = await this.customer(id);
    const oldValues = { fullName: user.fullName, phone: user.phone };
    user.fullName = dto.fullName; user.phone = dto.phone ?? null;
    await this.users.save(user);
    await this.audit.log({ adminId: admin.id, action: 'customer.update', entityType: 'user', entityId: id, oldValues, newValues: { fullName: user.fullName, phone: user.phone }, req });
    return view(user);
  }

  @Patch(':id/status')
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOperation({ summary: 'Khóa hoặc mở khóa khách hàng', description: 'Khóa sẽ thu hồi mọi phiên. Mở khóa về active nếu email đã xác thực.' })
  @ApiData(AdminUserRowDto, { description: 'Khách hàng sau cập nhật' })
  @ApiErrors(E.unauthorized(), E.forbidden(), E.notFound('khách hàng'), E.validation({}))
  async status(@CurrentUser() admin: AuthUser, @Param('id', uuidPipe) id: string, @Body() dto: UpdateUserStatusDto, @Req() req: Request) {
    if (id === admin.id) throw validationError('id', 'Không thể tự khóa chính mình');
    const user = await this.customer(id);
    const next = dto.status === UserStatus.Locked ? UserStatus.Locked : user.emailVerifiedAt ? UserStatus.Active : UserStatus.Unverified;
    if (next === user.status) throw validationError('status', `Tài khoản đã ở trạng thái ${user.status}`);
    const previous = user.status;
    await this.users.setStatus(id, next);
    if (next === UserStatus.Locked) await this.tokens.revokeAllForUser(id);
    user.status = next;
    await this.audit.log({ adminId: admin.id, action: next === UserStatus.Locked ? 'user.lock' : 'user.unlock', entityType: 'user', entityId: id, oldValues: { status: previous }, newValues: { status: next, reason: dto.reason ?? null }, req });
    return view(user);
  }

  private async customer(id: string) {
    const user = await this.users.findById(id);
    if (!user || user.role !== UserRole.User) throw new NotFoundException('Không tìm thấy khách hàng');
    return user;
  }
}
