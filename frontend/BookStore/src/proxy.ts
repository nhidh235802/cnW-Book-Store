import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { SERVER_API_URL } from "@/lib/api/client";
import type { Envelope } from "@/lib/api/client";
import type { TokenPairDto } from "@/lib/api/dto";
import {
  AUTH_COOKIE,
  EXPIRES_COOKIE,
  REFRESH_COOKIE,
  REMEMBER_COOKIE,
  SESSION_COOKIE_NAMES,
  isExpired,
  sessionCookies,
} from "@/lib/auth/session";

function redirectToLogin(request: NextRequest) {
  const loginUrl = new URL("/login", request.url);
  loginUrl.searchParams.set("next", request.nextUrl.pathname);
  const response = NextResponse.redirect(loginUrl);
  SESSION_COOKIE_NAMES.forEach((name) => response.cookies.delete(name));
  return response;
}

async function refresh(refreshToken: string) {
  try {
    const response = await fetch(`${SERVER_API_URL}/auth/refresh`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ refreshToken }),
      cache: "no-store",
    });
    if (!response.ok) return undefined;
    return ((await response.json()) as Envelope<TokenPairDto>).data;
  } catch {
    return undefined;
  }
}

// Account and checkout pages require a signed-in session. An expired access token is
// refreshed here, before Server Components read it, so they never see a stale token.
export async function proxy(request: NextRequest) {
  const accessToken = request.cookies.get(AUTH_COOKIE)?.value;
  const refreshToken = request.cookies.get(REFRESH_COOKIE)?.value;

  if (accessToken && !isExpired(request.cookies.get(EXPIRES_COOKIE)?.value)) return NextResponse.next();
  if (!refreshToken) return accessToken ? NextResponse.next() : redirectToLogin(request);

  const tokens = await refresh(refreshToken);
  if (!tokens) return redirectToLogin(request);

  const cookies = sessionCookies(tokens, request.cookies.get(REMEMBER_COOKIE)?.value === "1");
  // Forward the new token to this render, and store it in the browser.
  cookies.forEach(({ name, value }) => request.cookies.set(name, value));
  const response = NextResponse.next({ request: { headers: request.headers } });
  cookies.forEach(({ name, value, maxAge }) =>
    response.cookies.set({ name, value, maxAge, path: "/", sameSite: "lax" }),
  );
  return response;
}

export const config = {
  matcher: ["/account/:path*", "/checkout/:path*"],
};
