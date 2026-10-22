export function formatDate(iso: string, style: "short" | "long" = "long"): string {
  return new Intl.DateTimeFormat("en-US", {
    month: style === "short" ? "short" : "long",
    day: "numeric",
    year: "numeric",
  }).format(new Date(iso));
}
