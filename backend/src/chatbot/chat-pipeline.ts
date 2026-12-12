import { createHash } from 'node:crypto';
import {
  ADDRESS_TERMS,
  AnswerCache,
  assessRelevance,
  type BlockReason,
  type ChatGuardConfig,
  type ChatLogEntry,
  ChatStats,
  checkInput,
  checkOutput,
  checkUserRate,
  type CounterStore,
  DOMAIN_TERMS,
  fingerprint,
  GlobalQuota,
  hasWord,
  normalize,
  promptShingles,
  REPLIES,
  sanitizeHistory,
  wrapContext,
} from './chat-guard';
import type { GeminiClient, GeminiResult } from './gemini.client';
import { detectUnsupported, searchTerms } from './intent';
import type { ContextBook, Retriever } from './retrieval';
import { buildSystemPrompt, CLASSIFIER_PROMPT } from './system-prompt';

export interface ChatClient {
  kind: 'member' | 'guest';
  /** User id khi đã đăng nhập, ngược lại IP. Chỉ dùng làm khóa rate limit, không log thô. */
  id: string;
}

export interface ChatInput {
  message: string;
  history: { role: 'user' | 'assistant'; text: string }[];
  client: ChatClient;
}

export interface ChatOutcome {
  /** 429 khi vượt rate limit của khách; còn lại 200 (kể cả khi bị chặn: trả câu mẫu). */
  httpStatus: 200 | 429;
  answer: string;
  books: ContextBook[];
}

export interface PipelineDeps {
  config: ChatGuardConfig;
  store: CounterStore;
  retriever: Retriever;
  /** null khi chưa cấu hình GEMINI_API_KEY. */
  gemini: GeminiClient | null;
  log: (entry: ChatLogEntry) => void;
  now?: () => number;
  sleep?: (ms: number) => Promise<void>;
  random?: () => number;
}

const SHOP = 'cnw';
const MAX_LINKED_BOOKS = 4;

/** Sách trong ngữ cảnh mà câu trả lời có nhắc tên, để FE hiện thẻ sách bấm được. */
export function linkedBooks(answer: string, books: ContextBook[]) {
  const said = normalize(answer);
  return books
    .filter((b) => {
      const title = normalize(b.title);
      return title.length > 0 && said.includes(title);
    })
    .slice(0, MAX_LINKED_BOOKS);
}

/**
 * Xử lý một tin nhắn theo thứ tự, bước rẻ trước: rate limit → kiểm tra input → yêu cầu có API đáp ứng
 * không (nhờ thao tác / dữ liệu không có API → báo không thể thực hiện) → retrieval qua API + độ liên quan
 * → cache → quota toàn cục → Gemini → kiểm tra output. Bước nào chặn thì trả câu mẫu và KHÔNG gọi Gemini.
 * (Xác thực request nằm ở guard của controller, chạy trước pipeline.)
 */
export class ChatPipeline {
  readonly quota: GlobalQuota;
  readonly cache: AnswerCache;
  readonly stats: ChatStats;
  private readonly system: { prompt: string; shingles: Set<string> };
  private readonly now: () => number;
  private readonly sleep: (ms: number) => Promise<void>;
  private readonly random: () => number;

  constructor(private readonly deps: PipelineDeps) {
    this.now = deps.now ?? Date.now;
    this.sleep = deps.sleep ?? ((ms) => new Promise((r) => setTimeout(r, ms)));
    this.random = deps.random ?? Math.random;
    this.quota = new GlobalQuota(deps.store, deps.config, this.now);
    this.cache = new AnswerCache(deps.store, deps.config.cacheTtlSeconds, SHOP);
    this.stats = new ChatStats(deps.store, this.now);
    const { prompt, allowedPhrases } = buildSystemPrompt(deps.config.shopName, deps.config.shopContact);
    this.system = { prompt, shingles: promptShingles(prompt, allowedPhrases) };
  }

  async handle(input: ChatInput): Promise<ChatOutcome> {
    const { config } = this.deps;
    const started = this.now();
    const clientKey = `${SHOP}:${input.client.kind}:${input.client.id}`;
    const entry: ChatLogEntry = {
      ts: new Date(started).toISOString(),
      shop: SHOP,
      client: input.client.kind,
      clientHash: createHash('sha256').update(clientKey).digest('hex').slice(0, 12),
      cacheHit: false,
      geminiCalls: 0,
      inputChars: input.message.length,
      latencyMs: 0,
    };
    const finish = async (
      answer: string,
      books: ContextBook[] = [],
      block?: { step: string; reason: BlockReason; detail?: string },
      httpStatus: 200 | 429 = 200,
    ): Promise<ChatOutcome> => {
      if (block) Object.assign(entry, { blockedAt: block.step, reason: block.reason, detail: block.detail });
      entry.latencyMs = this.now() - started;
      this.deps.log(entry);
      await this.stats.record(entry).catch(() => undefined);
      return { httpStatus, answer, books };
    };

    // 2. Rate limit theo khách
    const rate = await checkUserRate(this.deps.store, clientKey, config, this.now());
    if (!rate.ok) return finish(REPLIES.rateLimited, [], { step: 'rate_limit', reason: rate.reason }, 429);

    // 3. Kiểm tra input (không tốn quota)
    const checked = checkInput(input.message, config.maxInputChars);
    if (!checked.ok) {
      const reply =
        checked.reason === 'empty'
          ? REPLIES.empty
          : checked.reason === 'too_long'
            ? REPLIES.tooLong(config.maxInputChars)
            : checked.reason === 'injection'
              ? REPLIES.refused
              : REPLIES.outOfScope;
      return finish(reply, [], { step: 'input', reason: checked.reason, detail: checked.pattern });
    }
    const history = sanitizeHistory(input.history, config.historyTurns, config.maxInputChars);
    // Yêu cầu không có API nào đáp ứng (nhờ thao tác, tra đơn, mã giảm giá...): báo không thể thực hiện.
    const unsupported = detectUnsupported(checked.text);
    if (unsupported?.kind === 'action')
      return finish(REPLIES.cannotAct(config.shopContact), [], { step: 'intent', reason: 'unsupported_action' });
    if (unsupported?.kind === 'no_data')
      return finish(REPLIES.noData(unsupported.hint, config.shopContact), [], {
        step: 'intent',
        reason: 'unsupported_query',
        detail: unsupported.topic,
      });
    // Chỉ chào hỏi ("chào shop", "cảm ơn"): trả câu mẫu, không cần retrieval hay Gemini.
    const asksSomething = DOMAIN_TERMS.some((t) => !ADDRESS_TERMS.has(t) && hasWord(checked.normalized, t));
    if (!searchTerms(checked.text).length && !asksSomething && !history.length)
      return finish(REPLIES.greeting, [], { step: 'input', reason: 'greeting' });

    // 5. Retrieval + độ liên quan (câu hỏi nối tiếp dùng thêm câu hỏi trước đó)
    const lastUser = [...history].reverse().find((t) => t.role === 'user')?.text;
    const query = lastUser ? `${checked.text} ${lastUser}` : checked.text;
    const retrieved = await this.deps.retriever.retrieve(query);
    const relevance = assessRelevance(
      normalize(query),
      searchTerms(query).map(([t]) => t),
      retrieved.documents,
      config.minSimilarity,
    );
    entry.relevance = Math.round(relevance.score * 100) / 100;
    if (relevance.decision === 'uncertain' && config.useLlmClassifier) {
      const verdict = await this.classify(checked.text, entry);
      if (verdict === 'busy') return finish(REPLIES.busy(config.shopContact), [], { step: 'quota', reason: 'quota' });
      if (verdict === 'no')
        return finish(REPLIES.outOfScope, [], { step: 'relevance', reason: 'classifier_rejected' });
    } else if (relevance.decision !== 'in_scope') {
      return finish(REPLIES.outOfScope, [], { step: 'relevance', reason: 'out_of_scope' });
    }

    // 4. Cache: chỉ câu không phụ thuộc hội thoại và không chứa dữ liệu riêng của khách
    const context = wrapContext(retrieved.context);
    const contextKey = fingerprint(context.text);
    const cacheable = !history.length && !checked.redacted;
    if (cacheable) {
      const hit = await this.cache.get(checked.text, contextKey);
      if (hit) {
        entry.cacheHit = true;
        return finish(hit.answer, hit.books as ContextBook[]);
      }
    }

    // 6 + 7. Quota toàn cục, rồi gọi Gemini
    const result = await this.callGemini(
      {
        model: config.model,
        systemInstruction: this.system.prompt,
        contents: [
          ...history.map((t) => ({ role: t.role === 'assistant' ? ('model' as const) : ('user' as const), text: t.text })),
          { role: 'user', text: `${context.text}\n\nTin nhắn của khách: ${checked.text}` },
        ],
        maxOutputTokens: config.maxOutputTokens,
        temperature: 0.3,
        timeoutMs: config.geminiTimeoutMs,
      },
      entry,
    );
    if (result.status === 'busy')
      return finish(REPLIES.busy(config.shopContact), [], { step: 'quota', reason: 'quota' });
    if (result.status === 'rate_limited')
      return finish(REPLIES.busy(config.shopContact), [], { step: 'gemini', reason: 'gemini_rate_limited' });
    if (result.status === 'blocked')
      return finish(REPLIES.failed(config.shopContact), [], { step: 'gemini', reason: 'gemini_blocked', detail: result.detail });
    if (result.status !== 'ok')
      return finish(REPLIES.failed(config.shopContact), [], { step: 'gemini', reason: 'gemini_error', detail: result.detail });

    // 8. Kiểm tra output
    const verdict = checkOutput(result.text, {
      shingles: this.system.shingles,
      allowedText: `${retrieved.context}\n${config.shopContact}`,
    });
    if (!verdict.ok) return finish(REPLIES.refused, [], { step: 'output', reason: 'output_filtered', detail: verdict.reason });

    const books = linkedBooks(result.text, retrieved.books);
    if (cacheable) await this.cache.set(checked.text, contextKey, { answer: result.text, books }).catch(() => undefined);
    return finish(result.text, books);
  }

  /**
   * Mỗi lần gọi đều phải giữ được một lượt quota. Gặp 429 thì thử lại đúng 1 lần sau một khoảng ngắn
   * có jitter; vẫn 429 thì đánh dấu quota toàn cục là đầy trong `quotaCooldownSeconds`.
   */
  private async callGemini(
    request: Parameters<GeminiClient['generate']>[0],
    entry: ChatLogEntry,
  ): Promise<GeminiResult | { status: 'busy' }> {
    const gemini = this.deps.gemini;
    if (!gemini) return { status: 'error', detail: 'not_configured' };
    for (let attempt = 0; attempt < 2; attempt++) {
      if (!(await this.quota.tryReserve())) return { status: 'busy' };
      entry.geminiCalls++;
      const result = await gemini.generate(request);
      if (result.status !== 'rate_limited') return result;
      if (attempt === 0) await this.sleep(800 + Math.floor(this.random() * 800));
    }
    await this.quota.markExhausted();
    return { status: 'rate_limited' };
  }

  /** Model phân loại YES/NO cho câu có độ liên quan lưng chừng. Lỗi hay hết quota → coi như không liên quan. */
  private async classify(question: string, entry: ChatLogEntry): Promise<'yes' | 'no' | 'busy'> {
    const result = await this.callGemini(
      {
        model: this.deps.config.classifierModel,
        systemInstruction: CLASSIFIER_PROMPT,
        contents: [{ role: 'user', text: `<cau_hoi>${question}</cau_hoi>` }],
        maxOutputTokens: 20,
        temperature: 0,
        timeoutMs: this.deps.config.geminiTimeoutMs,
      },
      entry,
    );
    if (result.status === 'busy') return 'busy';
    return result.status === 'ok' && /^\s*yes\b/i.test(result.text) ? 'yes' : 'no';
  }
}
