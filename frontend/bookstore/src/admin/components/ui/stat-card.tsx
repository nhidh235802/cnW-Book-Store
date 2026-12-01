import type { ReactNode } from 'react'
import { cn } from '@/admin/lib/cn'

interface StatCardProps {
  label: string
  value: ReactNode
  /** Dòng phụ dưới số liệu, vd. "+12.4% vs previous period". */
  hint?: ReactNode
  /** Cỡ chữ của giá trị: "lg" cho số liệu chính, "md" cho ngày tháng. */
  valueSize?: 'lg' | 'md'
}

export function StatCard({ label, value, hint, valueSize = 'lg' }: StatCardProps) {
  return (
    <div className="rounded-lg border border-line bg-surface px-5 py-4">
      <p className="text-[13px] text-ink-muted">{label}</p>
      <p className={cn('mt-2 font-semibold text-ink', valueSize === 'lg' ? 'text-[28px] leading-tight' : 'text-base')}>
        {value}
      </p>
      {hint && <p className="mt-2 text-xs text-brand-600">{hint}</p>}
    </div>
  )
}

const GRID_COLUMNS = {
  3: 'lg:grid-cols-3',
  4: 'lg:grid-cols-4',
} as const

/** Lưới các StatCard, tự xuống dòng trên màn hình hẹp. */
export function StatGrid({ columns = 4, children }: { columns?: 3 | 4; children: ReactNode }) {
  return <div className={cn('mb-6 grid gap-5 sm:grid-cols-2', GRID_COLUMNS[columns])}>{children}</div>
}
