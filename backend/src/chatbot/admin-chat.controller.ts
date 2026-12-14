import { Controller, Get, HttpCode, Post } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Roles } from '../common/decorators/roles.decorator';
import { UserRole } from '../entities';
import { ChatbotService } from './chatbot.service';

/** Xem nhanh tình trạng chatbot. Chỉ admin. Không trả nội dung tin nhắn hay thông tin khách. */
@ApiTags('Admin / Chatbot')
@Roles(UserRole.Admin)
@Controller('admin/chat')
export class AdminChatController {
  constructor(private readonly chatbot: ChatbotService) {}

  @Get('stats')
  @ApiOperation({
    summary: 'Thống kê chatbot hôm nay',
    description:
      'Số tin nhắn hôm nay (giờ VN), số trúng cache, số lần gọi Gemini, số bị chặn theo từng lý do, và quota Gemini toàn cục đã dùng (ngày theo giờ Pacific). Bộ đếm mặc định nằm trong bộ nhớ process nên reset khi khởi động lại.',
  })
  stats() {
    return this.chatbot.stats();
  }

  @Post('cache/clear')
  @HttpCode(200)
  @ApiOperation({ summary: 'Xóa toàn bộ cache câu trả lời của chatbot' })
  async clearCache() {
    await this.chatbot.clearCache();
    return { message: 'Đã xóa cache chatbot' };
  }
}
