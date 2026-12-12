import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Redis from 'ioredis';
import { CatalogService } from '../catalog/catalog.service';
import { InjectRedis } from '../redis/redis.module';
import { SettingsService } from '../settings/settings.service';
import { loadChatGuardConfig, MemoryCounterStore, RedisCounterStore } from './chat-guard';
import { type ChatClient, ChatPipeline } from './chat-pipeline';
import type { ChatRequestDto } from './chatbot.dto';
import { HttpGeminiClient } from './gemini.client';
import { ApiRetriever } from './retrieval';

/**
 * Trợ lý hỏi đáp theo quy trình RAG: database → AI → người dùng, có các lớp bảo vệ quota free tier
 * và prompt injection (xem chat-pipeline.ts và thư mục chat-guard/).
 */
@Injectable()
export class ChatbotService {
  private readonly log = new Logger('Chatbot');
  readonly pipeline: ChatPipeline;

  constructor(catalog: CatalogService, settings: SettingsService, config: ConfigService, @InjectRedis() redis: Redis) {
    const guard = loadChatGuardConfig(process.env);
    const apiKey = config.get<string>('GEMINI_API_KEY')?.trim();
    if (!apiKey) this.log.warn('Chưa đặt GEMINI_API_KEY: chatbot chỉ trả câu mẫu');
    this.pipeline = new ChatPipeline({
      config: guard,
      // Mặc định bộ nhớ trong process (1 instance). Nhiều instance: CHAT_STORE=redis.
      store: guard.store === 'redis' ? new RedisCounterStore(redis) : new MemoryCounterStore(),
      // Chỉ lấy dữ liệu qua các hàm sau API catalog / settings công khai, không tự viết SQL.
      retriever: new ApiRetriever(catalog, settings),
      gemini: apiKey ? new HttpGeminiClient(apiKey) : null,
      // Một dòng JSON mỗi tin nhắn; không chứa nội dung tin nhắn, key hay PII.
      log: (entry) => this.log.log(JSON.stringify(entry)),
    });
  }

  chat(dto: ChatRequestDto, client: ChatClient) {
    return this.pipeline.handle({ message: dto.message, history: dto.history ?? [], client });
  }

  async stats() {
    return { ...(await this.pipeline.stats.today()), quota: await this.pipeline.quota.usage() };
  }

  clearCache() {
    return this.pipeline.cache.clear();
  }
}
