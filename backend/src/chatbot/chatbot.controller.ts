import {
  Body,
  CanActivate,
  Controller,
  ExecutionContext,
  HttpCode,
  HttpException,
  HttpStatus,
  Injectable,
  Logger,
  Post,
  Req,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';
import { CurrentUser, type AuthUser } from '../common/decorators/current-user.decorator';
import { OptionalAuth } from '../common/decorators/optional-auth.decorator';
import { clientIp, fromFrontend } from '../common/guards/client-throttler.guard';
import { ApiData, ApiErrors, E } from '../common/swagger/api-docs';
import { ChatRequestDto, ChatResponseDto } from './chatbot.dto';
import { ChatbotService } from './chatbot.service';

/**
 * Bước 1 — xác thực nguồn request. Khách luôn đi qua server Next (proxy /api/v1), server đó ký
 * mọi request bằng INTERNAL_API_KEY. Khi key đã được đặt, request gọi thẳng vào backend (bỏ qua
 * frontend, tự đặt IP giả…) bị từ chối 401 trước khi tốn bất kỳ tài nguyên nào.
 * Chưa đặt key (máy dev) thì cho qua, giống ClientThrottlerGuard.
 */
@Injectable()
export class FrontendOnlyGuard implements CanActivate {
  private readonly log = new Logger('Chatbot');

  canActivate(context: ExecutionContext) {
    if (!process.env.INTERNAL_API_KEY?.trim()) return true;
    const req = context.switchToHttp().getRequest<Request>();
    if (fromFrontend(req)) return true;
    this.log.warn(JSON.stringify({ ts: new Date().toISOString(), shop: 'cnw', blockedAt: 'auth', reason: 'auth' }));
    throw new UnauthorizedException('Yêu cầu không hợp lệ');
  }
}

@ApiTags('Chatbot')
@Controller('chat')
export class ChatbotController {
  constructor(private readonly chatbot: ChatbotService) {}

  @OptionalAuth()
  @UseGuards(FrontendOnlyGuard)
  @Post()
  @HttpCode(200)
  @ApiOperation({
    summary: 'Hỏi trợ lý tư vấn sách (RAG: dữ liệu cửa hàng → Gemini)',
    description:
      'Chỉ nhận request đi qua server frontend khi đã đặt INTERNAL_API_KEY. Server không lưu hội thoại: trình duyệt gửi kèm các lượt trước trong `history` (chỉ CHAT_HISTORY_TURNS lượt cuối được dùng). ' +
      'Câu bị chặn (injection, ngoài phạm vi, hết quota…) vẫn trả 200 với câu trả lời mẫu; vượt giới hạn của khách trả 429.',
  })
  @ApiData(ChatResponseDto, { description: 'Câu trả lời và các sách được nhắc tới' })
  @ApiErrors(E.validation(), E.unauthorized())
  async chat(@Body() dto: ChatRequestDto, @CurrentUser() user: AuthUser | undefined, @Req() req: Request) {
    const client = user ? { kind: 'member' as const, id: user.id } : { kind: 'guest' as const, id: clientIp(req) };
    const outcome = await this.chatbot.chat(dto, client);
    if (outcome.httpStatus === 429)
      throw new HttpException({ code: 'RATE_LIMITED', message: outcome.answer }, HttpStatus.TOO_MANY_REQUESTS);
    return { answer: outcome.answer, books: outcome.books };
  }
}
