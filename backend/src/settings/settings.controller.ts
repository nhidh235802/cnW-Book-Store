import { Controller, Get } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Public } from '../common/decorators/public.decorator';
import { ApiData } from '../common/swagger/api-docs';
import { SettingsDto } from './settings.dto';
import { SettingsService } from './settings.service';

@ApiTags('Settings')
@Controller('settings')
export class SettingsController {
  constructor(private readonly settings: SettingsService) {}

  @Public()
  @Get()
  @ApiOperation({
    summary: 'Cấu hình hệ thống cho FE hiển thị',
    description: 'Công khai, không cần đăng nhập. Server cache 60 giây.',
  })
  @ApiData(SettingsDto, { description: 'Các khóa cấu hình trong bảng `system_settings`' })
  all() {
    return this.settings.all();
  }
}
