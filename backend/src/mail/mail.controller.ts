import { Body, Controller, Post } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Roles } from '../common/decorators/roles.decorator';
import { ApiAuth, ApiData, ApiErrors, E } from '../common/swagger/api-docs';
import { UserRole } from '../entities';
import { MailJobDto, TestMailDto } from './mail.dto';
import { MailService } from './mail.service';

@ApiTags('Admin / Mail')
@ApiAuth()
@Roles(UserRole.Admin)
@Controller('admin/mail')
export class MailController {
  constructor(private readonly mail: MailService) {}

  @Post('test')
  @ApiOperation({
    summary: 'Gửi email thử',
    description:
      'Chỉ đẩy job vào hàng đợi `mail` và trả `jobId`; việc gửi thật diễn ra nền qua Brevo API (thử lại 3 lần nếu lỗi). 201 không đảm bảo thư đã tới — kiểm tra hộp thư, log server, hoặc `bull:mail:failed` trong Redis nếu không thấy.',
  })
  @ApiData(MailJobDto, { status: 201, description: 'Đã đưa email vào hàng đợi' })
  @ApiErrors(E.unauthorized(), E.forbidden(), E.validation({}))
  test(@Body() dto: TestMailDto) {
    return this.mail.send('test', dto.to, { message: 'Hệ thống gửi email hoạt động.' });
  }
}
