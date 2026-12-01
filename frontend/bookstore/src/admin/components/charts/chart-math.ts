export interface ChartPoint {
  label: string
  /** Giá trị chính – vẽ thành đường (vd. doanh thu). */
  value: number
  /** Giá trị phụ – vẽ thành cột (vd. số đơn hàng). */
  secondary?: number
}

/** Làm tròn bước lưới về số "đẹp": 1, 2, 2.5, 5 × 10^n. */
function niceStep(rough: number): number {
  if (rough <= 0) return 1
  const magnitude = 10 ** Math.floor(Math.log10(rough))
  const multiplier = [1, 2, 2.5, 5, 10].find((m) => m * magnitude >= rough) ?? 10
  return multiplier * magnitude
}

/** Các mốc trục Y từ 0 tới trên giá trị lớn nhất, vd. 2840 → [0, 1000, 2000, 3000]. */
export function buildTicks(maxValue: number, tickCount = 4): number[] {
  const step = niceStep(maxValue / tickCount)
  const count = Math.max(1, Math.ceil(maxValue / step))
  return Array.from({ length: count + 1 }, (_, index) => index * step)
}

/** Giữ đường cong không vọt quá hai điểm đầu/cuối (vd. xuống dưới 0). */
function between(value: number, a: number, b: number): number {
  return Math.min(Math.max(value, Math.min(a, b)), Math.max(a, b))
}

/** Đường cong mượt đi qua các điểm (Catmull-Rom → Bézier). */
export function smoothPath(points: readonly { x: number; y: number }[]): string {
  if (points.length === 0) return ''
  let path = `M ${points[0].x} ${points[0].y}`
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i - 1] ?? points[i]
    const p1 = points[i]
    const p2 = points[i + 1]
    const p3 = points[i + 2] ?? p2
    const c1x = p1.x + (p2.x - p0.x) / 6
    const c1y = between(p1.y + (p2.y - p0.y) / 6, p1.y, p2.y)
    const c2x = p2.x - (p3.x - p1.x) / 6
    const c2y = between(p2.y - (p3.y - p1.y) / 6, p1.y, p2.y)
    path += ` C ${c1x} ${c1y}, ${c2x} ${c2y}, ${p2.x} ${p2.y}`
  }
  return path
}

const compactFormatter = new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 })

/** 3000 → "3K ₫", 1500000 → "1.5M ₫" */
export function formatCompactCurrency(value: number): string {
  return `${compactFormatter.format(value)} ₫`
}
