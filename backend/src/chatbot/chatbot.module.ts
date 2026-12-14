import { Module } from '@nestjs/common';
import { CatalogModule } from '../catalog/catalog.module';
import { AdminChatController } from './admin-chat.controller';
import { ChatbotController, FrontendOnlyGuard } from './chatbot.controller';
import { ChatbotService } from './chatbot.service';

/** Trợ lý tư vấn: lấy dữ liệu qua API catalog / settings công khai rồi nhờ Gemini trả lời. */
@Module({
  imports: [CatalogModule],
  controllers: [ChatbotController, AdminChatController],
  providers: [ChatbotService, FrontendOnlyGuard],
})
export class ChatbotModule {}
