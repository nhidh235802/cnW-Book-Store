export const NAV_ITEMS = [
  { href: "/", label: "Home" },
  { href: "/books", label: "Shop" },
  { href: "/categories", label: "Categories" },
  { href: "/authors", label: "Authors" },
  { href: "/books?sort=newest", label: "New Arrivals" },
  { href: "/books?sort=featured", label: "Best Sellers" },
  { href: "/blogs", label: "Blog" },
  { href: "/about", label: "About" },
  { href: "/contact", label: "Contact" },
] as const;

export const TRACK_ORDER_ITEM = { href: "/track-order", label: "Track Order" } as const;

/** Query-string links (New Arrivals, Best Sellers) are never marked active. */
export function isActive(pathname: string, href: string) {
  if (href.includes("?")) return false;
  return href === "/" ? pathname === "/" : pathname.startsWith(href);
}
