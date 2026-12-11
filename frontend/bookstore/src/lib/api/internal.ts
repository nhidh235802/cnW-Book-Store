// Server only. Every visitor reaches the backend through this server, so we tell it who is really
// asking; otherwise its rate limit treats all of them as one client. The backend believes these
// headers only when the key matches its own INTERNAL_API_KEY (see ClientThrottlerGuard there).
const KEY_HEADER = "x-internal-key";
const IP_HEADER = "x-client-ip";

/**
 * Headers for a backend call. Pass the visitor's request headers when the call is made for one
 * visitor; leave them out for shared data fetched to render pages, which is not rate limited.
 */
export function internalHeaders(visitor?: Headers): Record<string, string> {
  const key = process.env.INTERNAL_API_KEY?.trim();
  if (!key) return {};
  if (!visitor) return { [KEY_HEADER]: key };
  // Set by the hosting platform (or by Next itself when nothing is in front of it).
  const ip = visitor.get("x-real-ip") ?? visitor.get("x-forwarded-for")?.split(",")[0].trim();
  return ip ? { [KEY_HEADER]: key, [IP_HEADER]: ip } : {};
}

/** The visitor's headers as they should reach the backend: whatever the browser claimed is dropped. */
export function forwardedHeaders(visitor: Headers) {
  const headers = new Headers(visitor);
  headers.delete(KEY_HEADER);
  headers.delete(IP_HEADER);
  for (const [name, value] of Object.entries(internalHeaders(visitor))) headers.set(name, value);
  return headers;
}
