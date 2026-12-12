import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { forwardedHeaders } from "@/lib/api/internal";
import { clearSession, isRemembered, refreshTokens, saveSession, sessionCookies } from "@/lib/auth/server-session";
import { AUTH_COOKIE, EXPIRES_COOKIE, REFRESH_COOKIE, isExpired } from "@/lib/auth/session";

function redirectToLogin(request: NextRequest) {
  const loginUrl = new URL("/login", request.url);
  loginUrl.searchParams.set("next", request.nextUrl.pathname);
  const response = NextResponse.redirect(loginUrl);
  clearSession(response);
  return response;
}

// Browser calls to /api/v1 are rewritten to the backend (next.config.ts); we add who is calling.
//
// Account pages require a signed-in session; checkout is open to guests. An expired access token
// is refreshed here, before Server Components read it, so they never see a stale token.
export async function proxy(request: NextRequest) {
  if (request.nextUrl.pathname.startsWith("/api/v1/")) {
    return NextResponse.next({ request: { headers: forwardedHeaders(request.headers) } });
  }

  const accessToken = request.cookies.get(AUTH_COOKIE)?.value;
  const refreshToken = request.cookies.get(REFRESH_COOKIE)?.value;

  if (accessToken && !isExpired(request.cookies.get(EXPIRES_COOKIE)?.value)) return NextResponse.next();
  if (!refreshToken) {
    const guestAllowed = request.nextUrl.pathname.startsWith("/checkout");
    return accessToken || guestAllowed ? NextResponse.next() : redirectToLogin(request);
  }

  let tokens;
  try {
    tokens = await refreshTokens(refreshToken, request.headers);
  } catch {
    // The backend is unavailable: keep the session, the page reports the failure.
    return NextResponse.next();
  }
  if (!tokens) return redirectToLogin(request);

  const remember = isRemembered(request);
  // Forward the new tokens to this render, and store them in the browser.
  sessionCookies(tokens, remember).forEach(({ name, value }) => request.cookies.set(name, value));
  const response = NextResponse.next({ request: { headers: request.headers } });
  saveSession(request, response, tokens, remember);
  return response;
}

export const config = {
  matcher: ["/account/:path*", "/checkout/:path*", "/api/v1/:path*"],
};
