import { NextResponse, type NextRequest } from "next/server";
import { clearSession, isCrossSite, isRemembered, refreshTokens, saveSession } from "@/lib/auth/server-session";
import { REFRESH_COOKIE } from "@/lib/auth/session";

/** 204: new tokens are in the cookies. 401: the session is over. 502: try again later. */
export async function POST(request: NextRequest) {
  if (isCrossSite(request)) return new NextResponse(null, { status: 403 });
  const refreshToken = request.cookies.get(REFRESH_COOKIE)?.value;
  try {
    const tokens = refreshToken ? await refreshTokens(refreshToken, request.headers) : undefined;
    if (!tokens) {
      const response = new NextResponse(null, { status: 401 });
      clearSession(response);
      return response;
    }
    const response = new NextResponse(null, { status: 204 });
    saveSession(request, response, tokens, isRemembered(request));
    return response;
  } catch {
    return new NextResponse(null, { status: 502 });
  }
}
