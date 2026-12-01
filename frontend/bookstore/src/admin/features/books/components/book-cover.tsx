import { ImageOff } from 'lucide-react'
import { cn } from '@/admin/lib/cn'

const SIZE_CLASSES = {
  sm: 'h-10 w-8',
  lg: 'h-32 w-24',
} as const

interface BookCoverProps {
  src: string | null
  title: string
  size?: keyof typeof SIZE_CLASSES
}

/** Ảnh bìa sách, có placeholder khi chưa có ảnh. */
export function BookCover({ src, title, size = 'sm' }: BookCoverProps) {
  if (!src) {
    return (
      <span
        role="img"
        aria-label={`${title} (no cover)`}
        className={cn(
          'flex shrink-0 items-center justify-center rounded-sm bg-surface-muted text-ink-muted',
          SIZE_CLASSES[size],
        )}
      >
        <ImageOff className="size-4" />
      </span>
    )
  }

  return (
    <img
      src={src}
      alt={`${title} cover`}
      className={cn('shrink-0 rounded-sm object-cover shadow-sm', SIZE_CLASSES[size])}
    />
  )
}
