const currencyFormatter = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
})

const numberFormatter = new Intl.NumberFormat('en-US')

const shortDateFormatter = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: '2-digit',
  year: 'numeric',
})

const longDateFormatter = new Intl.DateTimeFormat('en-US', {
  month: 'long',
  day: 'numeric',
  year: 'numeric',
})

/**
 * Chuỗi "YYYY-MM-DD" được hiểu là giờ địa phương
 * (new Date("2026-10-12") mặc định là UTC và có thể lùi 1 ngày).
 */
function toDate(value: string): Date {
  return /^\d{4}-\d{2}-\d{2}$/.test(value) ? new Date(`${value}T00:00:00`) : new Date(value)
}

/** 25 → "$25.00" */
export function formatCurrency(value: number): string {
  return currencyFormatter.format(value)
}

/** 1280 → "1,280" */
export function formatNumber(value: number): string {
  return numberFormatter.format(value)
}

/** "2026-10-12" → "Oct 12, 2026" */
export function formatDate(value: string): string {
  return shortDateFormatter.format(toDate(value))
}

/** "2026-10-12" → "October 12, 2026" */
export function formatLongDate(value: string): string {
  return longDateFormatter.format(toDate(value))
}

/** Ngày hôm nay dạng "YYYY-MM-DD" (giờ địa phương). */
export function today(): string {
  const now = new Date()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')
  return `${now.getFullYear()}-${month}-${day}`
}

/** "Administrator" → "AD", "Alex Johnson" → "AJ" */
export function initials(name: string): string {
  const words = name.trim().split(/\s+/)
  const letters = words.length > 1 ? words[0][0] + words[words.length - 1][0] : name.slice(0, 2)
  return letters.toUpperCase()
}

/** Chuyển tên thành slug: "Self Development" → "self-development" */
export function slugify(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}
