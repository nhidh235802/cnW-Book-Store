// Session = the token pair returned by /auth/login, /auth/register and /auth/refresh,
// kept in cookies so that server components and the proxy can read it as well as the browser.
import type { TokenPairDto } from "@/lib/api/dto";

export const AUTH_COOKIE = "cnw_token";
export const REFRESH_COOKIE = "cnw_refresh";
/** Epoch milliseconds at which the access token expires. */
export const EXPIRES_COOKIE = "cnw_token_exp";
/** "1" when the user ticked "Remember me": cookies then outlive the browser session. */
export const REMEMBER_COOKIE = "cnw_remember";

const THIRTY_DAYS = 60 * 60 * 24 * 30;

export interface CookieWrite {
  name: string;
  value: string;
  maxAge?: number;
}

/** Cookies to write for a fresh token pair. Shared by the browser and the proxy. */
export function sessionCookies(tokens: TokenPairDto, remember: boolean): CookieWrite[] {
  const maxAge = remember ? THIRTY_DAYS : undefined;
  return [
    { name: AUTH_COOKIE, value: tokens.accessToken, maxAge },
    { name: REFRESH_COOKIE, value: tokens.refreshToken, maxAge },
    { name: EXPIRES_COOKIE, value: String(Date.now() + tokens.expiresIn * 1000), maxAge },
    { name: REMEMBER_COOKIE, value: remember ? "1" : "0", maxAge },
  ];
}

export const SESSION_COOKIE_NAMES = [AUTH_COOKIE, REFRESH_COOKIE, EXPIRES_COOKIE, REMEMBER_COOKIE];

/** True when the access token is missing its expiry or expires within the next 30 seconds. */
export function isExpired(expiresAt: string | undefined) {
  const at = Number(expiresAt);
  return !at || at - 30_000 < Date.now();
}

// ---- Browser helpers -------------------------------------------------------

export function readCookie(name: string) {
  if (typeof document === "undefined") return undefined;
  const match = document.cookie.split("; ").find((part) => part.startsWith(`${name}=`));
  return match ? decodeURIComponent(match.slice(name.length + 1)) : undefined;
}

function writeCookie({ name, value, maxAge }: CookieWrite) {
  const age = maxAge === undefined ? "" : `; max-age=${maxAge}`;
  document.cookie = `${name}=${encodeURIComponent(value)}; path=/${age}; samesite=lax`;
}

export function saveSession(tokens: TokenPairDto, remember = readCookie(REMEMBER_COOKIE) === "1") {
  sessionCookies(tokens, remember).forEach(writeCookie);
  notify();
}

export function clearSession() {
  SESSION_COOKIE_NAMES.forEach((name) => writeCookie({ name, value: "", maxAge: 0 }));
  notify();
}

export function isSignedIn() {
  return Boolean(readCookie(AUTH_COOKIE) || readCookie(REFRESH_COOKIE));
}

// Lets hooks (cart, wishlist) react when the user signs in or out in this tab.
const listeners = new Set<() => void>();

export function onSessionChange(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function notify() {
  listeners.forEach((listener) => listener());
}
