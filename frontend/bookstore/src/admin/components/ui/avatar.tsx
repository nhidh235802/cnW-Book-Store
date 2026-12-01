import { cn } from '@/admin/lib/cn'
import { initials } from '@/admin/lib/format'

export function Avatar({ name, className }: { name: string; className?: string }) {
  return (
    <span
      aria-hidden
      className={cn(
        'inline-flex size-8 shrink-0 items-center justify-center rounded-full bg-brand-50 text-xs font-semibold text-brand-600',
        className,
      )}
    >
      {initials(name)}
    </span>
  )
}
