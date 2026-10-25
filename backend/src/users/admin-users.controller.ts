import {
  Body,
  Controller,
  Get,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Patch,
  Query,
  Req,
} from '@nestjs/common';
import { ApiOperation, ApiParam, ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';
import { AuditService } from '../audit/audit.service';
import { toUserProfile } from '../auth/auth.service';
import { TokenService } from '../auth/token.service';
import { CurrentUser, type AuthUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { toPage } from '../common/dto/page.dto';
import { parseSort } from '../common/dto/sort';
import { validationError } from '../common/errors';
import { ApiAuth, ApiData, ApiErrors, ApiPaged, E } from '../common/swagger/api-docs';
import { User, UserRole, UserStatus } from '../entities';
import {
  AdminUserQueryDto,
  UpdateUserRoleDto,
  UpdateUserStatusDto,
} from './dto/admin-users.dto';
import { AdminUserRowDto } from './dto/user-profile.dto';
import { UsersService } from './users.service';

const USER_SORTS = {
  created: 'u.createdAt',
  last_login: 'u.lastLoginAt',
  email: 'u.email',
  full_name: 'u.fullName',
};

const toAdminRow = (u: User) => ({ ...toUserProfile(u), lastLoginAt: u.lastLoginAt });
const uuidPipe = new ParseUUIDPipe({ errorHttpStatusCode: 422 });
const idParam = () => ApiParam({ name: 'id', format: 'uuid', description: 'Id người dùng' });

/** A09 Quản lý người dùng (admin). Mọi thay đổi vai trò/trạng thái thu hồi phiên và ghi audit. */
@ApiTags('Admin / Users')
@ApiAuth()
@Roles(UserRole.Admin)
@Controller('admin/users')
export class AdminUsersController {
  constructor(
    private readonly users: UsersService,
    private readonly tokens: TokenService,
    private readonly audit: AuditService,
  ) {}

  private async getOrFail(id: string) {
    const user = await this.users.findById(id);
    if (!user) throw new NotFoundException('Không tìm thấy người dùng');
    return user;
  }

  @Get()
  @ApiOperation({
    summary: 'Danh sách người dùng',
    description:
      'Tìm theo email/họ tên (`keyword`), lọc `role`/`status`, sắp xếp `sort` (`created`, `last_login`, `email`, `full_name` + `_asc`/`_desc`; mặc định `created_desc`), phân trang `page` + `limit`.',
  })
  @ApiPaged(AdminUserRowDto, 'Trang người dùng')
  @ApiErrors(E.unauthorized(), E.forbidden(), E.validation({}))
  async list(@Query() query: AdminUserQueryDto) {
    const [rows, total] = await this.users.search({
      keyword: query.keyword?.trim() || undefined,
      role: query.role,
      status: query.status,
      order: parseSort(query.sort, USER_SORTS, { column: 'u.createdAt', dir: 'DESC' }),
      skip: query.skip,
      take: query.limit,
    });
    return toPage(rows.map(toAdminRow), total, query);
  }

  @Get(':id')
  @idParam()
  @ApiOperation({ summary: 'Chi tiết một người dùng' })
  @ApiData(AdminUserRowDto, { description: 'Người dùng' })
  @ApiErrors(E.unauthorized(), E.forbidden(), E.notFound('người dùng'), E.validation({}))
  async detail(@Param('id', uuidPipe) id: string) {
    return toAdminRow(await this.getOrFail(id));
  }

  @Patch(':id/status')
  @idParam()
  @ApiOperation({
    summary: 'Khóa / mở khóa tài khoản',
    description:
      'Khóa: thu hồi mọi phiên của người đó ngay lập tức. Mở khóa: về `active` nếu đã xác thực email, ngược lại về `unverified`. Không tự khóa chính mình. Ghi `audit_logs` (`user.lock` / `user.unlock`).',
  })
  @ApiData(AdminUserRowDto, { description: 'Người dùng sau khi đổi trạng thái' })
  @ApiErrors(E.unauthorized(), E.forbidden(), E.notFound('người dùng'), E.validation({}))
  async setStatus(
    @CurrentUser() admin: AuthUser,
    @Param('id', uuidPipe) id: string,
    @Body() dto: UpdateUserStatusDto,
    @Req() req: Request,
  ) {
    if (id === admin.id) throw validationError('id', 'Không thể tự khóa chính mình');
    const user = await this.getOrFail(id);

    const next =
      dto.status === UserStatus.Locked
        ? UserStatus.Locked
        : user.emailVerifiedAt
          ? UserStatus.Active
          : UserStatus.Unverified;
    if (next === user.status) {
      throw validationError('status', `Tài khoản đã ở trạng thái ${user.status}`);
    }

    await this.users.setStatus(id, next);
    if (next === UserStatus.Locked) await this.tokens.revokeAllForUser(id);
    await this.audit.log({
      adminId: admin.id,
      action: next === UserStatus.Locked ? 'user.lock' : 'user.unlock',
      entityType: 'user',
      entityId: id,
      oldValues: { status: user.status },
      newValues: { status: next, reason: dto.reason ?? null },
      req,
    });
    return toAdminRow({ ...user, status: next });
  }

  @Patch(':id/role')
  @idParam()
  @ApiOperation({
    summary: 'Đổi vai trò (user ↔ admin)',
    description:
      'Thu hồi mọi phiên của người bị đổi để token mới mang vai trò mới. Không tự đổi vai trò của chính mình; chỉ cấp admin cho tài khoản `active`. Ghi `audit_logs` (`user.role_change`).',
  })
  @ApiData(AdminUserRowDto, { description: 'Người dùng sau khi đổi vai trò' })
  @ApiErrors(E.unauthorized(), E.forbidden(), E.notFound('người dùng'), E.validation({}))
  async setRole(
    @CurrentUser() admin: AuthUser,
    @Param('id', uuidPipe) id: string,
    @Body() dto: UpdateUserRoleDto,
    @Req() req: Request,
  ) {
    if (id === admin.id) throw validationError('id', 'Không thể tự đổi vai trò của chính mình');
    const user = await this.getOrFail(id);
    if (user.role === dto.role) {
      throw validationError('role', `Tài khoản đã có vai trò ${user.role}`);
    }
    if (dto.role === UserRole.Admin && user.status !== UserStatus.Active) {
      throw validationError('role', 'Chỉ cấp quyền admin cho tài khoản đang hoạt động');
    }

    await this.users.setRole(id, dto.role);
    await this.tokens.revokeAllForUser(id);
    await this.audit.log({
      adminId: admin.id,
      action: 'user.role_change',
      entityType: 'user',
      entityId: id,
      oldValues: { role: user.role },
      newValues: { role: dto.role },
      req,
    });
    return toAdminRow({ ...user, role: dto.role });
  }
}
