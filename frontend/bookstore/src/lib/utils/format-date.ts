export function formatDate(iso: string, style: "short" | "long" = "long"): string {
  return new Intl.DateTimeFormat("vi-VN", {
    month: style === "short" ? "short" : "long",
    day: "numeric",
    year: "numeric",
  }).format(new Date(iso));
}
