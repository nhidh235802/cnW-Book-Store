export interface GeminiRequest {
  model: string;
  systemInstruction: string;
  contents: { role: 'user' | 'model'; text: string }[];
  maxOutputTokens: number;
  temperature: number;
  timeoutMs: number;
}

export type GeminiResult =
  | { status: 'ok'; text: string }
  /** HTTP 429: hết quota hoặc gọi quá nhanh. */
  | { status: 'rate_limited' }
  /** Bị bộ lọc an toàn chặn (prompt hoặc câu trả lời). */
  | { status: 'blocked'; detail: string }
  /** Không có chữ nào (vd. hết maxOutputTokens khi model "suy nghĩ"). */
  | { status: 'empty'; detail: string }
  | { status: 'error'; detail: string };

/** Một lần gọi generateContent. Không tự thử lại: pipeline quyết định để mỗi lần gọi đều được trừ quota. */
export interface GeminiClient {
  generate(request: GeminiRequest): Promise<GeminiResult>;
}

const URL_BASE = 'https://generativelanguage.googleapis.com/v1beta/models';

/** Chặn từ mức trung bình trở lên cho 4 nhóm nội dung. */
const SAFETY_SETTINGS = [
  'HARM_CATEGORY_HARASSMENT',
  'HARM_CATEGORY_HATE_SPEECH',
  'HARM_CATEGORY_SEXUALLY_EXPLICIT',
  'HARM_CATEGORY_DANGEROUS_CONTENT',
].map((category) => ({ category, threshold: 'BLOCK_MEDIUM_AND_ABOVE' }));

interface ApiResponse {
  candidates?: {
    content?: { parts?: { text?: string; thought?: boolean }[] };
    finishReason?: string;
  }[];
  promptFeedback?: { blockReason?: string };
}

/** Che mọi chuỗi giống API key trước khi đưa thông báo lỗi vào log. */
const scrub = (s: string) => s.replace(/AIza[0-9A-Za-z_-]+/g, 'AIza***');

export class HttpGeminiClient implements GeminiClient {
  /** Key chỉ nằm trong bộ nhớ server, gửi qua header (không qua URL, nên không lọt vào log truy cập). */
  constructor(private readonly apiKey: string) {}

  async generate(req: GeminiRequest): Promise<GeminiResult> {
    let response: Response;
    try {
      response = await fetch(`${URL_BASE}/${encodeURIComponent(req.model)}:generateContent`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': this.apiKey },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: req.systemInstruction }] },
          contents: req.contents.map((c) => ({ role: c.role, parts: [{ text: c.text }] })),
          safetySettings: SAFETY_SETTINGS,
          generationConfig: { temperature: req.temperature, maxOutputTokens: req.maxOutputTokens },
        }),
        signal: AbortSignal.timeout(req.timeoutMs),
      });
    } catch (error) {
      return { status: 'error', detail: scrub(`network: ${(error as Error).name}`) };
    }
    if (response.status === 429) return { status: 'rate_limited' };
    if (!response.ok) {
      const body = scrub((await response.text().catch(() => '')).slice(0, 300));
      return { status: 'error', detail: `http ${response.status}: ${body}` };
    }

    const body = (await response.json()) as ApiResponse;
    if (body.promptFeedback?.blockReason)
      return { status: 'blocked', detail: `prompt: ${body.promptFeedback.blockReason}` };
    const candidate = body.candidates?.[0];
    const finish = candidate?.finishReason ?? 'none';
    if (['SAFETY', 'PROHIBITED_CONTENT', 'BLOCKLIST', 'SPII', 'RECITATION'].includes(finish))
      return { status: 'blocked', detail: `finish: ${finish}` };
    const text = (candidate?.content?.parts ?? [])
      .filter((p) => !p.thought && p.text)
      .map((p) => p.text)
      .join('')
      .trim();
    return text ? { status: 'ok', text } : { status: 'empty', detail: `finish: ${finish}` };
  }
}
