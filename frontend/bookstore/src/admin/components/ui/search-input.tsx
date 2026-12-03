import type { InputHTMLAttributes } from 'react'
import { Search } from 'lucide-react'
import { cn } from '@/admin/lib/cn'

interface SearchInputProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> {
  /** Kiểu nền: "outline" (viền trắng, trong danh sách) hoặc "filled" (nền xám, trên topbar). */
  appearance?: 'outline' | 'filled'
}

export function SearchInput({ appearance = 'outline', className, ...props }: SearchInputProps) {
  return (
    <div className={cn('relative', className)}>
      <Search
        aria-hidden
        className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-muted"
      />
      <input
        type="search"
        className={cn(
          'h-10 w-full rounded-md pr-3 pl-9 text-sm text-ink placeholder:text-ink-muted',
          'focus:ring-2 focus:ring-brand-100 focus:outline-none',
          appearance === 'outline'
            ? 'border border-line bg-surface focus:border-brand-600'
            : 'border border-transparent bg-surface-muted focus:border-brand-600 focus:bg-surface',
        )}
        {...props}
      />
    </div>
  )
}
