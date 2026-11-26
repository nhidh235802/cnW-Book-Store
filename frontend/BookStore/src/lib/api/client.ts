const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:5000/api/v1";

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

/** Thin JSON wrapper around fetch for calling the cnW backend. */
export async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    cache: "no-store",
    ...init,
    headers: { "Content-Type": "application/json", ...init?.headers },
  });

  if (!response.ok) {
    const text = await response.text().catch(() => "");
    throw new ApiError(response.status, text || `HTTP ${response.status}`);
  }

  const text = await response.text().catch(() => "");
  if (!text) throw new ApiError(response.status, "Empty response from server");
  try {
    return JSON.parse(text) as T;
  } catch {
    throw new ApiError(response.status, `Invalid JSON response: ${text.slice(0, 100)}`);
  }
}
