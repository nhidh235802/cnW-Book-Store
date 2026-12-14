// Bản giả dùng chung cho test chatbot. Không gọi Gemini hay DB thật.
import { type ChatGuardConfig, type ChatLogEntry, loadChatGuardConfig, MemoryCounterStore, normalize } from '../chat-guard';
import { ChatPipeline, type ChatInput } from '../chat-pipeline';
import type { GeminiClient, GeminiRequest, GeminiResult } from '../gemini.client';
import type { RetrievedContext, Retriever } from '../retrieval';

/** Gemini giả: KHÔNG bao giờ gọi API thật. Ghi lại mọi request để kiểm tra. */
export class FakeGemini implements GeminiClient {
  requests: GeminiRequest[] = [];
  constructor(private readonly reply: (req: GeminiRequest, n: number) => GeminiResult = () => ({ status: 'ok', text: 'Dạ, sách "Lịch Sử Qua Bữa Ăn" giá 120.000đ, còn hàng.' })) {}
  async generate(req: GeminiRequest) {
    this.requests.push(req);
    return this.reply(req, this.requests.length);
  }
}

export const BOOK_CONTEXT = [
  '## Chính sách cửa hàng',
  '- Phí giao hàng: 30.000đ cho mỗi đơn.',
  '## Sách trong kho khớp với câu hỏi',
  '1. "Lịch Sử Qua Bữa Ăn" Tác giả: Marek Ostrowski Thể loại: Lịch sử Giá: 120.000đ Còn hàng',
].join('\n');

export class FakeRetriever implements Retriever {
  calls = 0;
  constructor(private readonly context = BOOK_CONTEXT) {}
  async retrieve(): Promise<RetrievedContext> {
    this.calls++;
    return {
      context: this.context,
      documents: [normalize(this.context), normalize('phí ship giao hàng thanh toán đổi trả')],
      books: [{ id: 'b1', slug: 'lich-su-qua-bua-an', title: 'Lịch Sử Qua Bữa Ăn', coverUrl: null, price: 120000, salePrice: null, inStock: true }],
    };
  }
}

export function makePipeline(overrides: Partial<ChatGuardConfig> = {}, gemini: FakeGemini | null = new FakeGemini(), retriever = new FakeRetriever()) {
  const logs: ChatLogEntry[] = [];
  const sleeps: number[] = [];
  const pipeline = new ChatPipeline({
    config: { ...loadChatGuardConfig({}), shopContact: 'hotro@cnw.vn', ...overrides },
    store: new MemoryCounterStore(),
    retriever,
    gemini,
    log: (e) => logs.push(e),
    sleep: async (ms) => void sleeps.push(ms),
    random: () => 0.5,
  });
  return { pipeline, gemini, retriever, logs, sleeps };
}

export const ask = (message: string, history: ChatInput['history'] = [], id = '1.2.3.4'): ChatInput => ({
  message,
  history,
  client: { kind: 'guest', id },
});
