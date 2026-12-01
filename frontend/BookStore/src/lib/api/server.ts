// Server-side API access for Server Components.
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { AUTH_COOKIE } from "@/lib/auth/session";
import { ApiError, serverApiUrl, sendRequest, type Envelope, type RequestOptions } from "./client";

/**
 * Anonymous request (catalogue, blog). Reads no request data, so it can run inside `"use cache"`.
 */
export function publicRequest<T>(path: string, options?: RequestOptions): Promise<Envelope<T>> {
  return sendRequest<T>(serverApiUrl(), path, options);
}

/**
 * Request on behalf of the signed-in user, using the access token cookie. The proxy refreshes
 * the token before account pages render, so a 401 here means the session is gone: sign in again.
 * Reads cookies, so callers must render inside a <Suspense> boundary.
 */
export async function userRequest<T>(path: string, options: RequestOptions = {}): Promise<Envelope<T>> {
  const token = (await cookies()).get(AUTH_COOKIE)?.value;
  if (!token) redirect("/login");
  try {
    return await sendRequest<T>(
      serverApiUrl(),
      path,
      { ...options, headers: { Authorization: `Bearer ${token}`, ...options.headers } },
      { cache: "no-store" },
    );
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) redirect("/login");
    throw error;
  }
}

export async function hasSession() {
  return (await cookies()).has(AUTH_COOKIE);
}

/** Request that works for guests too; signed-in users are identified by their token. */
export async function visitorRequest<T>(path: string, options: RequestOptions = {}): Promise<Envelope<T>> {
  if (await hasSession()) return userRequest<T>(path, options);
  return sendRequest<T>(serverApiUrl(), path, options, { cache: "no-store" });
}
