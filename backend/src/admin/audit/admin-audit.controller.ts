import { Controller, Get, Query } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Roles } from '../../common/decorators/roles.decorator';
import { ApiAuth, ApiErrors, ApiPaged, E } from '../../common/swagger/api-docs';
import { UserRole } from '../../entities';
import { AdminAuditLogQueryDto, AuditLogRowDto } from './admin-audit.dto';
import { AdminAuditService } from './admin-audit.service';

/** A04 Nhật ký hoạt động admin — chỉ đọc. */
@ApiTags('Admin / Audit logs')
@ApiAuth()
@Roles(UserRole.Admin)
@Controller('admin/audit-logs')
export class AdminAuditLogsController {
  constructor(private readonly service: AdminAuditService) {}

  @Get()
  @ApiOperation({
    summary: 'Danh sách nhật ký hoạt động admin',
    description:
      'Lọc `q` (tên/email admin, hành động, id đối tượng), `adminId`, `action` (khớp tiền tố, ví dụ `coupon.`), `entityType`, `from`/`to` (ngày, giờ VN; mỗi đầu mút độc lập); sort mặc định `created_desc` (chỉ hỗ trợ `created`). Giữ tên admin đã bị xóa.',
  })
  @ApiPaged(AuditLogRowDto, 'Trang nhật ký')
  @ApiErrors(E.unauthorized(), E.forbidden(), E.validation({}))
  list(@Query() query: AdminAuditLogQueryDto) {
    return this.service.list(query);
  }
}
