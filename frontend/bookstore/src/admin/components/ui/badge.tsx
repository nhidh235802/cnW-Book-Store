import type { ReactNode } from 'react'
import { cn } from '@/admin/lib/cn'
import type { StatusConfig } from '@/admin/lib/status'
import { TONE_BADGE_CLASSES, type Tone } from './styles'

export function Badge({ tone = 'neutral', children }: { tone?: Tone; children: ReactNode }) {
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap',
        TONE_BADGE_CLASSES[tone],
      )}
    >
      {children}
    </span>
  )
}

/** Badge trạng thái, lấy nhãn + màu từ StatusConfig của feature. */
export function StatusBadge<S extends string>({ status, config }: { status: S; config: StatusConfig<S> }) {
  const { label, tone } = config[status]
  return <Badge tone={tone}>{label}</Badge>
}
