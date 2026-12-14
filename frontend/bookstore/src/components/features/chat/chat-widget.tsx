"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { Icon } from "@/components/common/icon";
import { askAssistant, CHAT_MAX_INPUT_CHARS, type ChatBook, type ChatTurn } from "@/lib/api/chat";
import { errorMessage } from "@/lib/api/client";
import { cn } from "@/lib/utils/cn";
import { formatPrice } from "@/lib/utils/format-price";

interface Message extends ChatTurn {
  id: number;
  books?: ChatBook[];
  /** A failed request: shown to the reader, never sent back to the assistant. */
  error?: boolean;
}

const STORAGE_KEY = "cnw-chat";
const MAX_STORED = 30;
const GREETING = "Xin chào! Mình là trợ lý của cnW Book Store. Bạn cần tìm sách gì, hay muốn hỏi về giao hàng, thanh toán, đổi trả?";
const SUGGESTIONS = ["Gợi ý vài cuốn sách bán chạy", "Có sách thiếu nhi nào hay?", "Phí giao hàng bao nhiêu?", "Chính sách đổi trả thế nào?"];

let nextId = 1;
const newId = () => Date.now() * 100 + (nextId++ % 100);

/** The conversation lasts for the browser tab, so moving between pages keeps it. */
function loadMessages(): Message[] {
  try {
    const raw = window.sessionStorage.getItem(STORAGE_KEY);
    const parsed = raw ? (JSON.parse(raw) as Message[]) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveMessages(messages: Message[]) {
  try {
    window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(messages.slice(-MAX_STORED)));
  } catch {
    // Storage unavailable (private mode): the conversation lasts for this page only.
  }
}

/** Floating "ask the shop" chat in the storefront corner. */
export function ChatWidget() {
  const [open, setOpen] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (open) endRef.current?.scrollIntoView({ block: "end" });
  }, [open, messages, sending]);

  function toggle() {
    if (!loaded) {
      setMessages(loadMessages());
      setLoaded(true);
    }
    setOpen((value) => !value);
  }

  function update(next: Message[]) {
    setMessages(next);
    saveMessages(next);
  }

  async function send(text: string) {
    const message = text.trim().slice(0, CHAT_MAX_INPUT_CHARS);
    if (!message || sending) return;
    const history = messages.filter((m) => !m.error).map(({ role, text }) => ({ role, text }));
    const withQuestion = [...messages, { id: newId(), role: "user" as const, text: message }];
    update(withQuestion);
    setInput("");
    setSending(true);
    try {
      const reply = await askAssistant(message, history);
      update([...withQuestion, { id: newId(), role: "assistant", text: reply.answer, books: reply.books }]);
    } catch (error) {
      // The backend sends a friendly message (e.g. for 429); never show raw technical errors.
      const text = errorMessage(error, "Không kết nối được trợ lý. Vui lòng thử lại.");
      update([...withQuestion, { id: newId(), role: "assistant", text, error: true }]);
    } finally {
      setSending(false);
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void send(input);
  }

  function handleKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    // Enter sends; Shift+Enter starts a new line; keep Enter while composing Vietnamese with an IME.
    if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      void send(input);
    }
  }

  return (
    <div className="pointer-events-none fixed inset-x-3 bottom-3 z-50 flex flex-col items-end gap-3 sm:inset-x-auto sm:right-6 sm:bottom-6">
      {open && (
        <section
          role="dialog"
          aria-label="Trợ lý tư vấn sách"
          onKeyDown={(event) => event.key === "Escape" && setOpen(false)}
          className="pointer-events-auto flex h-[min(560px,calc(100dvh-6rem))] w-full flex-col overflow-hidden rounded-md border border-line bg-surface shadow-[0_12px_40px_rgba(40,28,10,0.22)] sm:w-[380px]"
        >
          <header className="flex items-center justify-between gap-3 bg-primary px-4 py-3 text-white">
            <div>
              <p className="font-serif text-lg leading-tight">Trợ lý tư vấn sách</p>
              <p className="text-caption text-white/75">Trả lời dựa trên dữ liệu của cửa hàng</p>
            </div>
            <div className="flex items-center gap-1">
              {messages.length > 0 && (
                <button
                  type="button"
                  onClick={() => update([])}
                  disabled={sending}
                  className="rounded-sm px-2 py-1 text-caption text-white/85 hover:bg-white/10 disabled:opacity-50"
                >
                  Cuộc trò chuyện mới
                </button>
              )}
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Đóng khung chat"
                className="rounded-sm p-1.5 hover:bg-white/10"
              >
                <Icon name="x" size={18} />
              </button>
            </div>
          </header>

          <div className="flex-1 space-y-3 overflow-y-auto bg-background px-4 py-4" aria-live="polite">
            <Bubble role="assistant" text={GREETING} />
            {messages.length === 0 && (
              <div className="flex flex-wrap gap-2 pt-1">
                {SUGGESTIONS.map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => void send(s)}
                    className="rounded-full border border-line bg-surface px-3 py-1.5 text-meta text-ink-soft transition-colors hover:border-primary hover:text-primary"
                  >
                    {s}
                  </button>
                ))}
              </div>
            )}
            {messages.map((m) => (
              <div key={m.id} className="space-y-2">
                <Bubble role={m.role} text={m.text} error={m.error} />
                {m.books?.length ? <BookList books={m.books} onOpen={() => setOpen(false)} /> : null}
              </div>
            ))}
            {sending && (
              <p className="flex items-center gap-2 text-meta text-subtle">
                <span className="inline-flex gap-1" aria-hidden="true">
                  <span className="size-1.5 animate-bounce rounded-full bg-subtle [animation-delay:-0.3s]" />
                  <span className="size-1.5 animate-bounce rounded-full bg-subtle [animation-delay:-0.15s]" />
                  <span className="size-1.5 animate-bounce rounded-full bg-subtle" />
                </span>
                Đang tìm trong kho sách…
              </p>
            )}
            <div ref={endRef} />
          </div>

          <form onSubmit={handleSubmit} className="flex items-end gap-2 border-t border-line bg-surface p-3">
            <label htmlFor="chat-input" className="sr-only">
              Câu hỏi của bạn
            </label>
            <textarea
              id="chat-input"
              autoFocus
              rows={1}
              value={input}
              maxLength={CHAT_MAX_INPUT_CHARS}
              onChange={(event) => setInput(event.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Hỏi về sách, giá, giao hàng…"
              className="max-h-28 min-h-10 flex-1 resize-none rounded-sm border border-line bg-surface px-3 py-2 text-meta outline-none [field-sizing:content] focus:border-primary"
            />
            <button
              type="submit"
              disabled={sending || !input.trim()}
              aria-label="Gửi câu hỏi"
              className="button-primary flex size-10 shrink-0 items-center justify-center rounded-sm text-white disabled:opacity-50"
            >
              <Icon name="arrow-right" size={18} />
            </button>
          </form>
        </section>
      )}

      <button
        type="button"
        onClick={toggle}
        aria-expanded={open}
        aria-label={open ? "Đóng trợ lý tư vấn" : "Mở trợ lý tư vấn sách"}
        className="pointer-events-auto flex size-14 items-center justify-center rounded-full bg-primary text-white shadow-[0_8px_24px_rgba(30,77,54,0.35)] transition-colors hover:bg-primary-hover"
      >
        <Icon name={open ? "x" : "message"} size={24} />
      </button>
    </div>
  );
}

function Bubble({ role, text, error }: { role: ChatTurn["role"]; text: string; error?: boolean }) {
  const mine = role === "user";
  return (
    <div className={cn("flex", mine ? "justify-end" : "justify-start")}>
      <p
        className={cn(
          "max-w-[85%] rounded-md px-3 py-2 text-meta whitespace-pre-line break-words",
          mine && "rounded-br-xs bg-primary text-white",
          !mine && !error && "rounded-bl-xs border border-line bg-surface text-foreground",
          error && "rounded-bl-xs border border-danger/30 bg-danger/5 text-danger",
        )}
      >
        {text}
      </p>
    </div>
  );
}

function BookList({ books, onOpen }: { books: ChatBook[]; onOpen: () => void }) {
  return (
    <ul className="space-y-2">
      {books.map((b) => {
        const onSale = b.salePrice !== null && b.salePrice < b.price;
        return (
          <li key={b.id}>
            <Link
              href={`/books/${b.slug}`}
              onClick={onOpen}
              className="flex items-center gap-3 rounded-sm border border-line bg-surface p-2 transition-colors hover:border-primary"
            >
              <div className="relative h-14 w-10 shrink-0 overflow-hidden rounded-xs bg-cream">
                {b.coverUrl ? (
                  <Image src={b.coverUrl} alt="" fill sizes="40px" unoptimized className="object-cover" />
                ) : (
                  <Icon name="book-open" size={18} className="absolute inset-0 m-auto text-subtle" />
                )}
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-meta font-semibold text-foreground">{b.title}</p>
                <p className="text-caption text-muted">
                  {onSale ? (
                    <>
                      <span className="font-semibold text-cta">{formatPrice(b.salePrice!)}</span>{" "}
                      <s>{formatPrice(b.price)}</s>
                    </>
                  ) : (
                    formatPrice(b.price)
                  )}
                  {!b.inStock && " · Tạm hết hàng"}
                </p>
              </div>
              <Icon name="chevron-right" size={16} className="shrink-0 text-subtle" />
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
