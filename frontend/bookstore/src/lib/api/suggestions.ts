// Search-as-you-type for the header. Public data, so no session is attached.
import { BROWSER_API_URL, sendRequest } from "./client";
import type { SuggestionsDto } from "./dto";

const cache = new Map<string, SuggestionsDto>();

/** GET /search/suggestions (the API wants 2–100 characters). Each term is asked once per visit. */
export async function fetchSuggestions(term: string): Promise<SuggestionsDto> {
  const q = term.slice(0, 100);
  const known = cache.get(q);
  if (known) return known;
  const { data } = await sendRequest<SuggestionsDto>(BROWSER_API_URL, "/search/suggestions", {
    query: { q, limit: 5 },
  });
  cache.set(q, data);
  return data;
}
