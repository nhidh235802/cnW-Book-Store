// Shop assistant (POST /chat). The backend looks up books and store policies in the database,
// then asks Gemini to answer from them. It keeps no conversation state: the browser sends the history.
// All real limits (length, rate, quota, prompt-injection filtering) are enforced by the backend.
import { browserRequest } from "./browser";

export interface ChatTurn {
  role: "user" | "assistant";
  text: string;
}

export interface ChatBook {
  id: string;
  slug: string;
  title: string;
  coverUrl: string | null;
  price: number;
  salePrice: number | null;
  inStock: boolean;
}

export interface ChatReply {
  answer: string;
  /** Books from the store's data that the answer mentions. */
  books: ChatBook[];
}

/** Mirrors the backend defaults (CHAT_MAX_INPUT_CHARS, CHAT_HISTORY_TURNS); only for the user's convenience. */
export const CHAT_MAX_INPUT_CHARS = 500;
const CHAT_HISTORY_TURNS = 6;

/** Signed-in members send their session token, so the backend limits them per account rather than per IP. */
export async function askAssistant(message: string, history: ChatTurn[]): Promise<ChatReply> {
  const { data } = await browserRequest<ChatReply>("/chat", {
    method: "POST",
    body: {
      message: message.slice(0, CHAT_MAX_INPUT_CHARS),
      history: history.slice(-CHAT_HISTORY_TURNS).map((t) => ({ role: t.role, text: t.text })),
    },
  });
  return data;
}
