// Transport shared by the server (lib/api/server.ts) and the browser (lib/api/browser.ts).
// Every successful response is `{ data, meta? }`; every error is `{ error: { code, message, details } }`.
import type { PageMeta } from "./dto";

/**
 * Absolute API base used on the server, read only from .env (API_URL=http://localhost:5000/api/v1).
 * The browser goes through the same-origin rewrite in next.config.ts.
 */
export function serverApiUrl() {
  const url = process.env.API_URL?.trim().replace(/\/+$/, "");
  if (!url) throw new Error("Missing API_URL in frontend/bookstore/.env (see .env.example)");
  return url;
}
export const BROWSER_API_URL = "/api/v1";

export interface ApiErrorDetail {
  field: string;
  message: string;
}

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public code = "UNKNOWN_ERROR",
    public details: ApiErrorDetail[] = [],
  ) {
    super(message);
    this.name = "ApiError";
  }
}

export function isNotFound(error: unknown) {
  return error instanceof ApiError && error.status === 404;
}

/** Turns any thrown value into a message that is safe to show in a form. */
export function errorMessage(error: unknown, fallback = "Something went wrong. Please try again.") {
  if (error instanceof ApiError) return error.details[0]?.message ?? error.message ?? fallback;
  return fallback;
}

export interface Envelope<T> {
  data: T;
  meta?: PageMeta;
  [extra: string]: unknown;
}

export type QueryValue = string | number | boolean | null | undefined;

export interface RequestOptions {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  query?: Record<string, QueryValue>;
  body?: unknown;
  headers?: Record<string, string>;
}

export function buildPath(path: string, query?: Record<string, QueryValue>) {
  if (!query) return path;
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== null && value !== "") params.set(key, String(value));
  }
  const qs = params.toString();
  return qs ? `${path}?${qs}` : path;
}

async function toApiError(response: Response) {
  let message = response.statusText || `Request failed with status ${response.status}`;
  let code: string | undefined;
  let details: ApiErrorDetail[] | undefined;
  try {
    const body = (await response.json()) as { error?: { code?: string; message?: string; details?: ApiErrorDetail[] } };
    if (body.error) {
      message = body.error.message ?? message;
      code = body.error.code;
      details = body.error.details;
    }
  } catch {
    // Body was not JSON; keep the status text.
  }
  return new ApiError(response.status, message, code, details);
}

/** Sends one request and returns the parsed envelope. 204 responses resolve to `{ data: undefined }`. */
export async function sendRequest<T>(
  baseUrl: string,
  path: string,
  { method = "GET", query, body, headers }: RequestOptions = {},
  init?: RequestInit,
): Promise<Envelope<T>> {
  // File uploads: the browser sets the multipart Content-Type (with its boundary) itself.
  const isForm = body instanceof FormData;
  const response = await fetch(`${baseUrl}${buildPath(path, query)}`, {
    ...init,
    method,
    headers: {
      Accept: "application/json",
      ...(body !== undefined && !isForm && { "Content-Type": "application/json" }),
      ...headers,
    },
    body: body === undefined ? undefined : isForm ? body : JSON.stringify(body),
  });
  if (!response.ok) throw await toApiError(response);
  if (response.status === 204) return { data: undefined as T };
  return (await response.json()) as Envelope<T>;
}
