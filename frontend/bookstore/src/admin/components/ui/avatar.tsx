import { cn } from '@/admin/lib/cn'
import { initials } from '@/admin/lib/format'

/** Ảnh đại diện; chưa có ảnh thì hiện chữ cái đầu của tên. */
export function Avatar({ name, src, className }: { name: string; src?: string | null; className?: string }) {
  if (src) {
    // eslint-disable-next-line @next/next/no-img-element -- ảnh nhỏ trong admin
    return <img src={src} alt="" className={cn('size-8 shrink-0 rounded-full object-cover', className)} />
  }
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
