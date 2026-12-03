import { User } from 'lucide-react'
import { cn } from '@/admin/lib/cn'

const SIZE_CLASSES = { sm: 'size-9', lg: 'size-20' } as const

/** Ảnh tác giả, có placeholder khi chưa có. */
export function AuthorPhoto({ src, name, size = 'sm' }: { src: string | null; name: string; size?: 'sm' | 'lg' }) {
  const className = cn('shrink-0 rounded-full', SIZE_CLASSES[size])
  if (!src) {
    return (
      <span
        role="img"
        aria-label={`${name} (no photo)`}
        className={cn(className, 'flex items-center justify-center bg-surface-muted text-ink-muted')}
      >
        <User className="size-4" />
      </span>
    )
  }
  // eslint-disable-next-line @next/next/no-img-element -- ảnh nhỏ trong admin
  return <img src={src} alt={`${name} photo`} className={cn(className, 'object-cover')} />
}
