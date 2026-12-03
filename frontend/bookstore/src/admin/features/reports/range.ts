/**
 * Khoảng ngày của báo cáo: đọc từ URL, chọn cách gộp, và chia thành các khoảng để vẽ biểu đồ.
 * Mọi ngày là chuỗi "YYYY-MM-DD" theo giờ Việt Nam nên so sánh chuỗi được.
 */
import { addDays, formatAxisDate, formatDate, formatMonth, today } from '@/admin/lib/format'
import type { ReportInterval } from './types'

export type GroupBy = 'day' | 'week' | 'month'

export interface DateRange {
  from: string
  to: string
}

export interface ReportRange extends DateRange {
  groupBy: GroupBy
}

export const PRESET_DAYS = [7, 30, 90, 365] as const
export const DEFAULT_DAYS = 30
/** Trước ngày này cửa hàng chưa hoạt động; chặn gõ nhầm năm tạo ra hàng nghìn khoảng. */
export const MIN_DATE = '2000-01-01'
/** Nhiều khoảng hơn thì biểu đồ và bảng không đọc nổi → phải gộp thô hơn. */
const MAX_INTERVALS = 120

export const presetLabel = (days: number) => (days === 365 ? 'Last 12 months' : `Last ${days} days`)

/** `days` ngày gần nhất, gồm cả hôm nay. */
export function lastDays(days: number): DateRange {
  const to = today()
  return { from: addDays(to, 1 - days), to }
}

export const rangeLabel = (from: string, to: string) =>
  from.slice(0, 4) === to.slice(0, 4)
    ? `${formatAxisDate(from)} – ${formatDate(to)}`
    : `${formatDate(from)} – ${formatDate(to)}`

const dayNumber = (isoDate: string) => Date.parse(`${isoDate}T00:00:00Z`) / 86_400_000

const isDate = (value: string) =>
  /^\d{4}-\d{2}-\d{2}$/.test(value) &&
  !Number.isNaN(dayNumber(value)) &&
  new Date(`${value}T00:00:00Z`).toISOString().startsWith(value)

/** null = khoảng hợp lệ; ngược lại là lý do để hiện cạnh ô chọn ngày. */
export function rangeError(from: string, to: string): string | null {
  if (!isDate(from) || !isDate(to)) return 'Choose both dates.'
  if (from < MIN_DATE) return 'Dates start from the year 2000.'
  if (to > today()) return 'The end date cannot be in the future.'
  if (from > to) return 'The start date must not be after the end date.'
  return null
}

/** Những cách gộp không tạo quá nhiều khoảng cho `from`–`to`. */
export function allowedGroups({ from, to }: DateRange): GroupBy[] {
  const days = dayNumber(to) - dayNumber(from) + 1
  const groups: GroupBy[] = []
  if (days <= MAX_INTERVALS) groups.push('day')
  if (days / 7 <= MAX_INTERVALS) groups.push('week')
  groups.push('month')
  return groups
}

function defaultGroup({ from, to }: DateRange): GroupBy {
  const days = dayNumber(to) - dayNumber(from) + 1
  if (days <= 14) return 'day'
  return days <= 120 ? 'week' : 'month'
}

/** `?from=&to=&group=`; giá trị thiếu hoặc sai → 30 ngày gần nhất, cách gộp hợp với độ dài. */
export function readReportRange(request: Request): ReportRange {
  const params = new URL(request.url).searchParams
  const from = params.get('from') ?? ''
  const to = params.get('to') ?? ''
  const range = rangeError(from, to) ? lastDays(DEFAULT_DAYS) : { from, to }
  const asked = params.get('group') as GroupBy | null
  const groupBy = asked && allowedGroups(range).includes(asked) ? asked : defaultGroup(range)
  return { ...range, groupBy }
}

/** Thứ Hai của tuần chứa ngày này (khớp `date_trunc('week')` của Postgres). */
function mondayOf(isoDate: string) {
  const weekday = new Date(`${isoDate}T00:00:00Z`).getUTCDay()
  return addDays(isoDate, -((weekday + 6) % 7))
}

function nextMonth(firstOfMonth: string) {
  const date = new Date(`${firstOfMonth}T00:00:00Z`)
  date.setUTCMonth(date.getUTCMonth() + 1)
  return date.toISOString().slice(0, 10)
}

interface Point {
  period: string
}

/**
 * Ghép hai chuỗi số liệu của backend vào các khoảng liên tiếp; khoảng không có đơn tính là 0.
 * Khoảng đầu/cuối được cắt theo `from`/`to`. `days` gộp nhiều ngày khi `groupBy = 'day'`.
 */
export function buildIntervals(
  { from, to, groupBy }: ReportRange,
  revenue: readonly (Point & { revenue: number })[],
  orders: readonly (Point & { orderCount: number })[],
  days = 1,
): ReportInterval[] {
  // Nhãn phải duy nhất: khoảng trải qua nhiều năm thì kèm năm.
  const shortDate = from.slice(0, 4) === to.slice(0, 4) ? formatAxisDate : formatDate
  const first = groupBy === 'day' ? from : groupBy === 'week' ? mondayOf(from) : `${from.slice(0, 7)}-01`
  const next = (start: string) =>
    groupBy === 'month' ? nextMonth(start) : addDays(start, groupBy === 'week' ? 7 : days)

  const intervals: ReportInterval[] = []
  for (let start = first; start <= to; start = next(start)) {
    const end = addDays(next(start), -1)
    const inside = (point: Point) => point.period >= start && point.period <= end
    const shownFrom = start < from ? from : start
    const shownTo = end > to ? to : end
    const span = shownFrom === shownTo ? shortDate(shownFrom) : `${shortDate(shownFrom)} – ${shortDate(shownTo)}`
    intervals.push({
      label: groupBy === 'month' ? formatMonth(start) : span,
      axisLabel: groupBy === 'month' ? formatMonth(start) : shortDate(shownFrom),
      orders: orders.filter(inside).reduce((sum, point) => sum + point.orderCount, 0),
      revenue: revenue.filter(inside).reduce((sum, point) => sum + point.revenue, 0),
    })
  }
  return intervals
}
