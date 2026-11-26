// Browser-side API access for client components. Attaches the Bearer token (or the guest
// X-Cart-Token), refreshes an expired access token once, and unwraps the `data` envelope.
import {
  AUTH_COOKIE,
  EXPIRES_COOKIE,
  REFRESH_COOKIE,
  clearSession,
  isExpired,
  readCookie,
  saveSession,
} from "@/lib/auth/session";
import { ApiError, BROWSER_API_URL, sendRequest, type Envelope, type RequestOptions } from "./client";
import type { TokenPairDto } from "./dto";

const CART_TOKEN_KEY = "cnw-cart-token";

export function getCartToken() {
  try {
    return window.localStorage.getItem(CART_TOKEN_KEY) ?? undefined;
  } catch {
    return undefined;
  }
}

export function setCartToken(token: string | undefined) {
  try {
    if (token) window.localStorage.setItem(CART_TOKEN_KEY, token);
    else window.localStorage.removeItem(CART_TOKEN_KEY);
  } catch {
    // Storage unavailable (private mode): the guest cart lasts for this page only.
  }
}

let refreshing: Promise<boolean> | null = null;

/** Exchanges the refresh token for a new pair. Concurrent callers share one request. */
function refreshSession() {
  refreshing ??= (async () => {
    const refreshToken = readCookie(REFRESH_COOKIE);
    if (!refreshToken) return false;
    try {
      const { data } = await sendRequest<TokenPairDto>(BROWSER_API_URL, "/auth/refresh", {
        method: "POST",
        body: { refreshToken },
      });
      saveSession(data);
      return true;
    } catch {
      clearSession();
      return false;
    }
  })().finally(() => {
    refreshing = null;
  });
  return refreshing;
}

function authHeaders(): Record<string, string> {
  const token = readCookie(AUTH_COOKIE);
  if (token) return { Authorization: `Bearer ${token}` };
  const cartToken = getCartToken();
  return cartToken ? { "X-Cart-Token": cartToken } : {};
}

export async function browserRequest<T>(path: string, options: RequestOptions = {}): Promise<Envelope<T>> {
  if (readCookie(REFRESH_COOKIE) && isExpired(readCookie(EXPIRES_COOKIE))) await refreshSession();

  const send = () =>
    sendRequest<T>(BROWSER_API_URL, path, { ...options, headers: { ...authHeaders(), ...options.headers } });

  try {
    return await send();
  } catch (error) {
    const retry = error instanceof ApiError && error.status === 401 && readCookie(AUTH_COOKIE) && (await refreshSession());
    if (!retry) throw error;
    return send();
  }
}

/** Shorthand helpers returning only `data`. */
export const api = {
  get: async <T>(path: string, query?: RequestOptions["query"]) => (await browserRequest<T>(path, { query })).data,
  post: async <T>(path: string, body?: unknown) => (await browserRequest<T>(path, { method: "POST", body })).data,
  put: async <T>(path: string, body?: unknown) => (await browserRequest<T>(path, { method: "PUT", body })).data,
  patch: async <T>(path: string, body?: unknown) => (await browserRequest<T>(path, { method: "PATCH", body })).data,
  delete: async <T>(path: string) => (await browserRequest<T>(path, { method: "DELETE" })).data,
};
