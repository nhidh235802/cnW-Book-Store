export const NAV_ITEMS = [
  { href: "/", label: "Trang chủ" },
  { href: "/books", label: "Cửa hàng" },
  { href: "/categories", label: "Danh mục" },
  { href: "/authors", label: "Tác giả" },
  { href: "/about", label: "Giới thiệu" },
  { href: "/contact", label: "Liên hệ" },
] as const;

export const TRACK_ORDER_ITEM = { href: "/track-order", label: "Tra cứu đơn hàng" } as const;

/** Query-string links (New Arrivals, Best Sellers) are never marked active. */
export function isActive(pathname: string, href: string) {
  if (href.includes("?")) return false;
  return href === "/" ? pathname === "/" : pathname.startsWith(href);
}
