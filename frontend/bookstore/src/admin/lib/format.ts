/** Cửa hàng chạy theo giờ Việt Nam; API trả thời gian UTC. */
const TIME_ZONE = 'Asia/Ho_Chi_Minh'
const DAY_MS = 86_400_000

const currencyFormatter = new Intl.NumberFormat('vi-VN', {
  style: 'currency',
  currency: 'VND',
  maximumFractionDigits: 0,
})

const numberFormatter = new Intl.NumberFormat('en-US')

function dateFormatter(options: Intl.DateTimeFormatOptions, locale = 'en-US') {
  return new Intl.DateTimeFormat(locale, { ...options, timeZone: TIME_ZONE })
}

const shortDateFormatter = dateFormatter({ month: 'short', day: '2-digit', year: 'numeric' })
const longDateFormatter = dateFormatter({ month: 'long', day: 'numeric', year: 'numeric' })
const axisDateFormatter = dateFormatter({ month: 'short', day: '2-digit' })
const monthFormatter = dateFormatter({ month: 'short', year: 'numeric' })
const dateTimeFormatter = dateFormatter({
  month: 'short',
  day: '2-digit',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
})
/** en-CA cho ra dạng YYYY-MM-DD. */
const isoDateFormatter = dateFormatter({ year: 'numeric', month: '2-digit', day: '2-digit' }, 'en-CA')

/** "YYYY-MM-DD" là ngày theo giờ Việt Nam; còn lại là thời điểm ISO. */
function toDate(value: string): Date {
  return new Date(/^\d{4}-\d{2}-\d{2}$/.test(value) ? `${value}T00:00:00+07:00` : value)
}

/** 125000 → "125.000 ₫" */
export function formatCurrency(value: number): string {
  return currencyFormatter.format(value)
}

/** 1280 → "1,280" */
export function formatNumber(value: number): string {
  return numberFormatter.format(value)
}

/** → "Oct 12, 2026" */
export function formatDate(value: string): string {
  return shortDateFormatter.format(toDate(value))
}

/** → "October 12, 2026" */
export function formatLongDate(value: string): string {
  return longDateFormatter.format(toDate(value))
}

/** → "Oct 12" */
export function formatAxisDate(value: string): string {
  return axisDateFormatter.format(toDate(value))
}

/** → "Oct 2026" */
export function formatMonth(value: string): string {
  return monthFormatter.format(toDate(value))
}

/** → "Oct 12, 2026, 14:05" */
export function formatDateTime(value: string): string {
  return dateTimeFormatter.format(toDate(value))
}

/** Thời điểm ISO → ngày "YYYY-MM-DD" theo giờ Việt Nam. */
export function toIsoDate(value: string): string {
  return isoDateFormatter.format(toDate(value))
}

/** Ngày hôm nay "YYYY-MM-DD" theo giờ Việt Nam. */
export function today(): string {
  return isoDateFormatter.format(new Date())
}

/** addDays("2026-10-12", -1) → "2026-10-11" */
export function addDays(isoDate: string, days: number): string {
  return isoDateFormatter.format(new Date(toDate(isoDate).getTime() + days * DAY_MS))
}

/** Số ngày từ thời điểm `value` tới hôm nay. */
export function daysAgo(value: string): number {
  return Math.round((toDate(today()).getTime() - toDate(toIsoDate(value)).getTime()) / DAY_MS)
}

/** Cùng quy tắc với backend: 8–15 ký tự, chữ số, có thể bắt đầu bằng +. */
export function isPhone(value: string): boolean {
  return value.length <= 15 && /^\+?\d{8,15}$/.test(value)
}

/** "Administrator" → "AD", "Alex Johnson" → "AJ" */
export function initials(name: string): string {
  const words = name.trim().split(/\s+/)
  const letters = words.length > 1 ? words[0][0] + words[words.length - 1][0] : name.slice(0, 2)
  return letters.toUpperCase()
}

/** Chuyển tên thành slug: "Tiểu thuyết Đức" → "tieu-thuyet-duc" */
export function slugify(value: string): string {
  return value
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/đ/g, 'd')
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}
