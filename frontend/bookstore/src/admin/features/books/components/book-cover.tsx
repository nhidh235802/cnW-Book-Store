import Image from 'next/image'
import { ImageOff } from 'lucide-react'
import { cn } from '@/admin/lib/cn'

const SIZES = {
  sm: { className: 'h-10 w-8', width: 32, height: 40 },
  lg: { className: 'h-32 w-24', width: 96, height: 128 },
} as const

interface BookCoverProps {
  src: string | null
  title: string
  size?: keyof typeof SIZES
}

/** Ảnh bìa sách, có placeholder khi chưa có ảnh. */
export function BookCover({ src, title, size = 'sm' }: BookCoverProps) {
  const { className, width, height } = SIZES[size]

  if (!src) {
    return (
      <span
        role="img"
        aria-label={`${title} (no cover)`}
        className={cn(
          'flex shrink-0 items-center justify-center rounded-sm bg-surface-muted text-ink-muted',
          className,
        )}
      >
        <ImageOff className="size-4" />
      </span>
    )
  }

  return (
    <Image
      src={src}
      alt={`${title} cover`}
      width={width}
      height={height}
      unoptimized
      className={cn('shrink-0 rounded-sm object-cover shadow-sm', className)}
    />
  )
}
