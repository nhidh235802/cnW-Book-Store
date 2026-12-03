import { PRESET_DAYS, type GroupBy } from '@/admin/features/reports/range'

export type DashboardPeriod = (typeof PRESET_DAYS)[number]

export const DEFAULT_PERIOD: DashboardPeriod = 30

/** Cách gộp của biểu đồ cho từng kỳ, giữ số điểm quanh 7–15. `days`: số ngày mỗi điểm khi gộp theo ngày. */
export const DASHBOARD_PERIODS: Record<DashboardPeriod, { groupBy: GroupBy; days: number }> = {
  7: { groupBy: 'day', days: 1 },
  30: { groupBy: 'day', days: 3 },
  90: { groupBy: 'week', days: 1 },
  365: { groupBy: 'month', days: 1 },
}

/** `?period=7|30|90|365`; giá trị khác → 30. */
export function readPeriod(request: Request): DashboardPeriod {
  const asked = Number(new URL(request.url).searchParams.get('period'))
  return PRESET_DAYS.find((days) => days === asked) ?? DEFAULT_PERIOD
}
