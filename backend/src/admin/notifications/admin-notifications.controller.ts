import { Controller, Get } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Roles } from '../../common/decorators/roles.decorator';
import { ApiAuth, ApiData, ApiErrors, E } from '../../common/swagger/api-docs';
import { UserRole } from '../../entities';
import { AdminNotificationsDto } from './admin-notifications.dto';
import { AdminNotificationsService } from './admin-notifications.service';

/** Chuông thông báo trên header admin. */
@ApiTags('Admin / Notifications')
@ApiAuth()
@Roles(UserRole.Admin)
@Controller('admin/notifications')
export class AdminNotificationsController {
  constructor(private readonly service: AdminNotificationsService) {}

  @Get()
  @ApiOperation({
    summary: 'Số việc đang chờ xử lý',
    description: 'Tính trực tiếp từ dữ liệu hiện có; không có trạng thái đã đọc.',
  })
  @ApiData(AdminNotificationsDto, { description: 'Số việc chờ xử lý theo loại' })
  @ApiErrors(E.unauthorized(), E.forbidden())
  pending() {
    return this.service.pending();
  }
}
