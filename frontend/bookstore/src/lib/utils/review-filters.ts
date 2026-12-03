/** Review list filters, as kept in the URL (book page and /reviews). */
export interface ReviewFilters {
  stars?: number;
  photos: boolean;
  verified: boolean;
  page: number;
}

export function readReviewFilters(query: Record<string, string | string[] | undefined>): ReviewFilters {
  const stars = Number(query.stars);
  return {
    stars: Number.isInteger(stars) && stars >= 1 && stars <= 5 ? stars : undefined,
    photos: query.photos === "1",
    verified: query.verified === "1",
    page: Math.max(1, Math.trunc(Number(query.page)) || 1),
  };
}

/** The filters as URL parameters, without the page number. */
export function reviewParams({ stars, photos, verified }: ReviewFilters): Record<string, string | undefined> {
  return {
    stars: stars ? String(stars) : undefined,
    photos: photos ? "1" : undefined,
    verified: verified ? "1" : undefined,
  };
}
