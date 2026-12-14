import { useId, useState, type ReactNode } from 'react'
import { useElementWidth } from './use-element-width'
import { cn } from '@/admin/lib/cn'
import { buildTicks, smoothPath, type ChartPoint } from './chart-math'

// Chiều cao cố định; chiều rộng = chiều rộng thật của khung chứa,
// nên 1 đơn vị SVG = 1px và chữ trên trục luôn đúng cỡ.
const HEIGHT = 260
const PAD = { top: 16, right: 16, bottom: 32, left: 52 }
const PLOT_H = HEIGHT - PAD.top - PAD.bottom

interface TrendChartProps {
  points: readonly ChartPoint[]
  /** Định dạng nhãn trục Y, vd. 3000 → "$3k". */
  formatAxis: (value: number) => string
  /** Nội dung tooltip khi rê chuột vào một điểm. */
  renderTooltip: (point: ChartPoint) => ReactNode
  /** "ink" = đường đen + nền xám (Dashboard), "accent" = đường đồng (Reports). */
  variant?: 'ink' | 'accent'
  /** Vẽ cột cho `secondary` (vd. số đơn hàng) phía sau đường. */
  showBars?: boolean
  ariaLabel: string
}

/** Biểu đồ đường mượt + vùng tô, có thể kèm cột. Không phụ thuộc thư viện ngoài. */
export function TrendChart({
  points,
  formatAxis,
  renderTooltip,
  variant = 'ink',
  showBars = false,
  ariaLabel,
}: TrendChartProps) {
  const gradientId = useId()
  const [activeIndex, setActiveIndex] = useState<number | null>(null)
  const [containerRef, width] = useElementWidth<HTMLDivElement>(720)
  const plotWidth = Math.max(0, width - PAD.left - PAD.right)

  if (points.length === 0) return null

  const ticks = buildTicks(Math.max(...points.map((point) => point.value)))
  const yMax = ticks[ticks.length - 1]
  const barMax = Math.max(1, ...points.map((point) => point.secondary ?? 0))
  const columnWidth = plotWidth / points.length

  const coords = points.map((point, index) => ({
    x: PAD.left + columnWidth * (index + 0.5),
    y: PAD.top + PLOT_H * (1 - point.value / yMax),
  }))
  const linePath = smoothPath(coords)
  const baseline = PAD.top + PLOT_H
  const areaPath = `${linePath} L ${coords[coords.length - 1].x} ${baseline} L ${coords[0].x} ${baseline} Z`

  const colors =
    variant === 'ink'
      ? { line: 'var(--color-ink)', area: 'var(--color-ink-muted)', dot: 'white', dotStroke: 'var(--color-ink)' }
      : { line: 'var(--color-accent)', area: 'var(--color-accent)', dot: 'var(--color-brand-600)', dotStroke: 'white' }

  // Hiển thị tối đa ~8 nhãn trục X, ít hơn khi khung hẹp (mỗi nhãn cần khoảng 52px) để không chồng chữ.
  const maxLabels = Math.max(2, Math.min(8, Math.floor(plotWidth / 52)))
  const labelEvery = Math.ceil(points.length / maxLabels)
  // Điểm dày (vd. 90 ngày) thì chỉ vẽ chấm đang rê, và cột phải hẹp lại để không đè nhau.
  const dense = columnWidth < 14
  const barWidth = Math.max(1, Math.min(16, columnWidth - 2))
  // Nhãn đều nhau, luôn có nhãn cuối; bỏ nhãn đứng quá gần nhãn cuối.
  const lastIndex = points.length - 1
  const hasLabel = (index: number) =>
    index === lastIndex || (index % labelEvery === 0 && lastIndex - index >= labelEvery)

  const active = activeIndex === null ? null : { point: points[activeIndex], coord: coords[activeIndex] }

  return (
    <div ref={containerRef} className="relative">
      <svg
        viewBox={`0 0 ${width} ${HEIGHT}`}
        role="img"
        aria-label={ariaLabel}
        width={width}
        height={HEIGHT}
        className="block w-full"
      >
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={colors.area} stopOpacity={0.25} />
            <stop offset="100%" stopColor={colors.area} stopOpacity={0} />
          </linearGradient>
        </defs>

        {/* Lưới ngang + nhãn trục Y */}
        {ticks.map((tick) => {
          const y = PAD.top + PLOT_H * (1 - tick / yMax)
          return (
            <g key={tick}>
              <line
                x1={PAD.left}
                x2={width - PAD.right}
                y1={y}
                y2={y}
                stroke="var(--color-line)"
                strokeDasharray={tick === 0 ? undefined : '4 4'}
              />
              <text x={PAD.left - 10} y={y + 4} textAnchor="end" className="fill-ink-muted text-[11px]">
                {formatAxis(tick)}
              </text>
            </g>
          )
        })}

        {/* Cột (số lượng phụ) */}
        {showBars &&
          points.map((point, index) => {
            const height = (PLOT_H * 0.8 * (point.secondary ?? 0)) / barMax
            const isLast = index === points.length - 1
            return (
              <rect
                key={point.label}
                x={coords[index].x - barWidth / 2}
                y={baseline - height}
                width={barWidth}
                height={height}
                fill={isLast ? 'var(--color-accent-soft)' : 'var(--color-neutral-bg)'}
              />
            )
          })}

        <path d={areaPath} fill={`url(#${gradientId})`} />
        <path d={linePath} fill="none" stroke={colors.line} strokeWidth={2} />

        {coords.map((coord, index) =>
          dense && index !== activeIndex ? null : (
            <circle
              key={points[index].label}
              cx={coord.x}
              cy={coord.y}
              r={index === activeIndex ? 5 : 4}
              fill={colors.dot}
              stroke={colors.dotStroke}
              strokeWidth={1.5}
            />
          ),
        )}

        {/* Nhãn trục X */}
        {points.map((point, index) =>
          hasLabel(index) ? (
            <text
              key={point.label}
              x={coords[index].x}
              y={HEIGHT - 10}
              // Cột hẹp thì nhãn cuối canh phải, nếu không sẽ bị cắt ở mép.
              textAnchor={index === lastIndex && dense ? 'end' : 'middle'}
              className={cn('text-[11px]', index === activeIndex ? 'fill-ink font-semibold' : 'fill-ink-muted')}
            >
              {point.label}
            </text>
          ) : null,
        )}

        {/* Vùng nhận chuột trong suốt cho từng cột */}
        {points.map((point, index) => (
          <rect
            key={point.label}
            x={PAD.left + columnWidth * index}
            y={PAD.top}
            width={columnWidth}
            height={PLOT_H}
            fill="transparent"
            onMouseEnter={() => setActiveIndex(index)}
            onMouseLeave={() => setActiveIndex(null)}
          />
        ))}
      </svg>

      {active && (
        <div
          className="pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-[calc(100%+10px)] rounded-md border border-line bg-surface px-3 py-2 text-xs whitespace-nowrap shadow-md"
          style={{ left: `${(active.coord.x / width) * 100}%`, top: `${(active.coord.y / HEIGHT) * 100}%` }}
        >
          {renderTooltip(active.point)}
        </div>
      )}
    </div>
  )
}

/** Chú thích màu cho biểu đồ. */
export function ChartLegend({ items }: { items: readonly { label: string; color: string }[] }) {
  return (
    <ul className="flex flex-wrap items-center gap-4 text-[13px] text-ink-soft">
      {items.map((item) => (
        <li key={item.label} className="flex items-center gap-2">
          <span className="size-2.5 rounded-full" style={{ backgroundColor: item.color }} />
          {item.label}
        </li>
      ))}
    </ul>
  )
}
