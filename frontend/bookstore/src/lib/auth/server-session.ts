// Server side of the session (route handlers in app/session and proxy.ts). The backend returns the
// access token in the body and the refresh token as a `refresh_token` cookie scoped to its own
// /api/v1/auth path; we keep it in our own HttpOnly cookie so the proxy can read it on every page.
import type { NextRequest, NextResponse } from "next/server";
import { serverApiUrl } from "@/lib/api/client";
import { internalHeaders } from "@/lib/api/internal";
import { AUTH_COOKIE, EXPIRES_COOKIE, REFRESH_COOKIE, REMEMBER_COOKIE, SESSION_COOKIE_NAMES } from "./session";

const BACKEND_REFRESH_COOKIE = "refresh_token";
const THIRTY_DAYS = 60 * 60 * 24 * 30;

export interface SessionTokens {
  accessToken: string;
  refreshToken: string;
  /** Epoch milliseconds. */
  expiresAt: number;
}

function readExpiry(accessToken: string) {
  const payload = JSON.parse(Buffer.from(accessToken.split(".")[1], "base64url").toString()) as { exp: number };
  return payload.exp * 1000;
}

/** POSTs to a backend auth endpoint on behalf of a visitor (`visitor` = their request headers). */
export function postToBackend(
  path: string,
  init: { visitor: Headers; body?: unknown; headers?: Record<string, string> },
) {
  return fetch(`${serverApiUrl()}${path}`, {
    method: "POST",
    headers: {
      ...internalHeaders(init.visitor),
      Accept: "application/json",
      ...(init.body !== undefined && { "Content-Type": "application/json" }),
      ...init.headers,
    },
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
    cache: "no-store",
  });
}

/** Reads the token pair out of a successful login / verify-otp / refresh response. */
export async function readTokens(response: Response): Promise<SessionTokens> {
  const { data } = (await response.json()) as { data: { accessToken: string } };
  const prefix = `${BACKEND_REFRESH_COOKIE}=`;
  const cookie = response.headers.getSetCookie().find((value) => value.startsWith(prefix));
  if (!cookie) throw new Error("The backend did not return a refresh token");
  return {
    accessToken: data.accessToken,
    refreshToken: decodeURIComponent(cookie.slice(prefix.length).split(";")[0]),
    expiresAt: readExpiry(data.accessToken),
  };
}

export function refreshCookieHeader(refreshToken: string) {
  return { Cookie: `${BACKEND_REFRESH_COOKIE}=${encodeURIComponent(refreshToken)}` };
}

// A refresh token works once, but several requests can arrive with the same one (parallel
// navigations, prefetches, two tabs). They share one exchange, remembered for a short while.
const SHARE_MS = 30_000;
const globalStore = globalThis as typeof globalThis & {
  __cnwRefreshes?: Map<string, Promise<SessionTokens | undefined>>;
};
const refreshes = (globalStore.__cnwRefreshes ??= new Map());

/** Resolves to undefined when the session is over; rejects when the backend is unavailable. */
export function refreshTokens(refreshToken: string, visitor: Headers): Promise<SessionTokens | undefined> {
  const current = refreshes.get(refreshToken);
  if (current) return current;

  const exchange = (async () => {
    const response = await postToBackend("/auth/refresh", { visitor, headers: refreshCookieHeader(refreshToken) });
    if (response.status === 401) return undefined;
    if (!response.ok) throw new Error(`Refresh failed with status ${response.status}`);
    return readTokens(response);
  })();
  refreshes.set(refreshToken, exchange);
  const forget = () => refreshes.delete(refreshToken);
  exchange.then(() => setTimeout(forget, SHARE_MS), forget);
  return exchange;
}

export function sessionCookies(tokens: SessionTokens, remember: boolean) {
  const maxAge = remember ? THIRTY_DAYS : undefined;
  return [
    { name: AUTH_COOKIE, value: tokens.accessToken, httpOnly: false, maxAge },
    { name: REFRESH_COOKIE, value: tokens.refreshToken, httpOnly: true, maxAge },
    { name: EXPIRES_COOKIE, value: String(tokens.expiresAt), httpOnly: false, maxAge },
    { name: REMEMBER_COOKIE, value: remember ? "1" : "0", httpOnly: true, maxAge },
  ];
}

export function saveSession(request: NextRequest, response: NextResponse, tokens: SessionTokens, remember: boolean) {
  const secure = request.nextUrl.protocol === "https:";
  for (const cookie of sessionCookies(tokens, remember)) {
    response.cookies.set({ ...cookie, path: "/", sameSite: "lax", secure });
  }
}

export function clearSession(response: NextResponse) {
  SESSION_COOKIE_NAMES.forEach((name) => response.cookies.delete(name));
}

export function isRemembered(request: NextRequest) {
  return request.cookies.get(REMEMBER_COOKIE)?.value === "1";
}

/** Session endpoints only accept calls made by our own pages. */
export function isCrossSite(request: NextRequest) {
  return request.headers.get("sec-fetch-site") === "cross-site";
}
