import type { HTMLAttributes, ReactNode } from 'react'
import { cn } from '@/admin/lib/cn'

export function Card({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return <section className={cn('overflow-hidden rounded-lg border border-line bg-surface', className)} {...props} />
}

interface CardHeaderProps {
  title: ReactNode
  description?: ReactNode
  /** Nội dung bên phải tiêu đề: nút, link, ghi chú nhỏ... */
  aside?: ReactNode
  className?: string
}

export function CardHeader({ title, description, aside, className }: CardHeaderProps) {
  return (
    <header className={cn('flex items-start justify-between gap-4 px-6 pt-5 pb-4', className)}>
      <div>
        <h2 className="text-lg font-semibold text-ink">{title}</h2>
        {description && <p className="mt-1 text-[13px] text-ink-muted">{description}</p>}
      </div>
      {aside && <div className="shrink-0 text-[13px] text-ink-muted">{aside}</div>}
    </header>
  )
}

export function CardBody({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cn('px-6 pb-6', className)} {...props} />
}
