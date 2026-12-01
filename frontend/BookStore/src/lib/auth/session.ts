// Session cookies. They are written by the server only (app/session/*, proxy.ts); the browser
// reads the access token to call the API, but never sees the refresh token (HttpOnly).

export const AUTH_COOKIE = "cnw_token";
export const REFRESH_COOKIE = "cnw_refresh";
/** Epoch milliseconds at which the access token expires. */
export const EXPIRES_COOKIE = "cnw_token_exp";
/** "1" when the user ticked "Remember me": cookies then outlive the browser session. */
export const REMEMBER_COOKIE = "cnw_remember";

export const SESSION_COOKIE_NAMES = [AUTH_COOKIE, REFRESH_COOKIE, EXPIRES_COOKIE, REMEMBER_COOKIE];

/** True when the access token is missing its expiry or expires within the next 30 seconds. */
export function isExpired(expiresAt: string | undefined) {
  const at = Number(expiresAt);
  return !at || at - 30_000 < Date.now();
}

/** Only same-site paths may be followed after sign-in, to avoid open redirects. */
export function safeNextPath(next: string | null) {
  return next && /^\/(?![/\\])/.test(next) ? next : "/account";
}

// ---- Browser helpers -------------------------------------------------------

export function readCookie(name: string) {
  if (typeof document === "undefined") return undefined;
  const match = document.cookie.split("; ").find((part) => part.startsWith(`${name}=`));
  return match ? decodeURIComponent(match.slice(name.length + 1)) : undefined;
}

export function isSignedIn() {
  return Boolean(readCookie(AUTH_COOKIE));
}

/**
 * Full page load after signing in or out. A client-side navigation could reuse prefetched results
 * of the previous session, such as the redirect to /login.
 */
export function leaveTo(path: string) {
  window.location.assign(path);
}

// Lets hooks (cart, wishlist) react when the user signs in or out in this tab.
const listeners = new Set<() => void>();

export function onSessionChange(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function notifySessionChange() {
  listeners.forEach((listener) => listener());
}
