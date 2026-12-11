import { NextResponse, type NextRequest } from "next/server";
import { isCrossSite, postToBackend, readTokens, saveSession } from "./server-session";

function errorResponse(status: number, code: string, message: string) {
  return NextResponse.json({ error: { code, message } }, { status });
}

/**
 * Route handler for backend endpoints that start a session (login, verify-otp). Backend errors are
 * passed through unchanged; on success the tokens go into cookies and never into the response body.
 */
export function createSignInHandler(backendPath: string, fields: readonly string[]) {
  return async function POST(request: NextRequest) {
    if (isCrossSite(request)) return errorResponse(403, "FORBIDDEN", "Cross-site request");

    let input: Record<string, unknown>;
    try {
      input = (await request.json()) as Record<string, unknown>;
    } catch {
      return errorResponse(400, "BAD_REQUEST", "Invalid request");
    }

    try {
      // The backend rejects unknown fields, so only the listed ones are forwarded.
      const body = Object.fromEntries(fields.map((field) => [field, input[field]]));
      const upstream = await postToBackend(backendPath, { visitor: request.headers, body });
      if (!upstream.ok) {
        return new NextResponse(await upstream.text(), {
          status: upstream.status,
          headers: { "Content-Type": upstream.headers.get("Content-Type") ?? "application/json" },
        });
      }
      const response = NextResponse.json({ data: { signedIn: true } });
      saveSession(request, response, await readTokens(upstream), input.remember === true);
      return response;
    } catch (error) {
      console.error(`POST ${backendPath} failed`, error);
      return errorResponse(502, "BACKEND_UNAVAILABLE", "The server is not responding. Please try again.");
    }
  };
}
