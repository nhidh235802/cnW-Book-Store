/** Full backend API URL from .env, e.g. NEXT_PUBLIC_API_URL=http://localhost:5000/api/v1 */
const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL?.replace(/\/+$/, "");

if (!API_BASE_URL) {
  throw new Error("Missing NEXT_PUBLIC_API_URL in frontend/bookstore/.env");
}

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public code?: string,
  ) {
    super(message);
  }
}

/** Every successful response is wrapped in `{ data }` (FE_BE_CONTRACT.md §2). */
export interface ApiResponse<T> {
  data: T;
}

export interface PagedResponse<T> {
  data: T[];
  meta: { page: number; limit: number; total: number; totalPages: number };
}

type QueryValue = string | number | boolean | undefined | null;

/** Builds `?a=1&b=2`, skipping empty values. */
export function toQuery(params: Record<string, QueryValue>) {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== "") search.set(key, String(value));
  }
  const qs = search.toString();
  return qs ? `?${qs}` : "";
}

/** Thin JSON wrapper around fetch for calling the cnW backend. */
export async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...init,
    headers: { "Content-Type": "application/json", ...init?.headers },
  });
  if (!response.ok) {
    const text = await response.text();
    let message = text;
    let code: string | undefined;
    try {
      const body = JSON.parse(text) as { error?: { code?: string; message?: string } };
      message = body.error?.message ?? text;
      code = body.error?.code;
    } catch {
      // Non-JSON error body: keep the raw text.
    }
    throw new ApiError(response.status, message, code);
  }
  return response.json() as Promise<T>;
}

/** GET `{ data }` and unwrap it. */
export async function apiGet<T>(path: string): Promise<T> {
  return (await apiFetch<ApiResponse<T>>(path)).data;
}

/** GET a resource, returning `undefined` on 404 instead of throwing. */
export async function apiGetOptional<T>(path: string): Promise<T | undefined> {
  try {
    return await apiGet<T>(path);
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) return undefined;
    throw error;
  }
}
