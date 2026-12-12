import { NextResponse, type NextRequest } from "next/server";
import { clearSession, isCrossSite, postToBackend, refreshCookieHeader, refreshTokens } from "@/lib/auth/server-session";
import { AUTH_COOKIE, EXPIRES_COOKIE, REFRESH_COOKIE, isExpired } from "@/lib/auth/session";

/** Revokes the session on the backend; the local cookies are dropped even if that fails. */
export async function POST(request: NextRequest) {
  if (isCrossSite(request)) return new NextResponse(null, { status: 403 });
  let accessToken = request.cookies.get(AUTH_COOKIE)?.value;
  let refreshToken = request.cookies.get(REFRESH_COOKIE)?.value;
  try {
    // /auth/logout needs a live access token.
    if (refreshToken && isExpired(request.cookies.get(EXPIRES_COOKIE)?.value)) {
      const tokens = await refreshTokens(refreshToken, request.headers);
      accessToken = tokens?.accessToken;
      refreshToken = tokens?.refreshToken;
    }
    if (accessToken && refreshToken) {
      await postToBackend("/auth/logout", {
        visitor: request.headers,
        headers: { Authorization: `Bearer ${accessToken}`, ...refreshCookieHeader(refreshToken) },
      });
    }
  } catch (error) {
    console.error("Backend logout failed", error);
  }
  const response = new NextResponse(null, { status: 204 });
  clearSession(response);
  return response;
}
