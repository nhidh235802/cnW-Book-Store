import type { ReactNode } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { cn } from '@/admin/lib/cn'
import { Select } from './form'

const PAGE_SIZE_OPTIONS = [5, 10, 20, 50].map((size) => ({
  value: String(size),
  label: String(size),
}))

/** Số trang cần hiển thị: đầu, cuối, trang hiện tại ±1; khoảng trống giữa các cụm là 'gap'. */
function pageItems(page: number, count: number): (number | 'gap')[] {
  const shown = [...new Set([1, count, page - 1, page, page + 1])]
    .filter((number) => number >= 1 && number <= count)
    .sort((a, b) => a - b)
  return shown.flatMap((number, index) => (index > 0 && number - shown[index - 1] > 1 ? ['gap' as const, number] : [number]))
}

interface PaginationProps {
  page: number
  pageSize: number
  total: number
  /** Danh từ số nhiều hiển thị trong "Showing 1–8 of 8 books". */
  noun: string
  onPageChange: (page: number) => void
  onPageSizeChange: (pageSize: number) => void
}

export function Pagination({ page, pageSize, total, noun, onPageChange, onPageSizeChange }: PaginationProps) {
  const pageCount = Math.max(1, Math.ceil(total / pageSize))
  const from = total === 0 ? 0 : (page - 1) * pageSize + 1
  const to = Math.min(page * pageSize, total)

  return (
    <div className="flex flex-wrap items-center justify-between gap-4 border-t border-line px-4 py-3 sm:px-6">
      <p className="text-[13px] text-ink-muted">
        Showing {from}–{to} of {total} {noun}
      </p>

      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <label className="flex shrink-0 items-center gap-2 text-[13px] text-ink-muted">
          Per page
          <Select
            className="h-9 w-20"
            options={PAGE_SIZE_OPTIONS}
            value={String(pageSize)}
            onChange={(event) => onPageSizeChange(Number(event.target.value))}
          />
        </label>

        <nav aria-label="Pagination" className="flex flex-wrap items-center gap-1">
          <PageButton label="Previous page" disabled={page <= 1} onClick={() => onPageChange(page - 1)}>
            <ChevronLeft className="size-4" />
          </PageButton>
          {pageItems(page, pageCount).map((item, index) =>
            item === 'gap' ? (
              <span key={`gap-${index}`} aria-hidden className="px-1 text-ink-muted">
                …
              </span>
            ) : (
              <PageButton
                key={item}
                label={`Page ${item}`}
                active={item === page}
                onClick={() => onPageChange(item)}
              >
                {item}
              </PageButton>
            ),
          )}
          <PageButton label="Next page" disabled={page >= pageCount} onClick={() => onPageChange(page + 1)}>
            <ChevronRight className="size-4" />
          </PageButton>
        </nav>
      </div>
    </div>
  )
}

interface PageButtonProps {
  label: string
  active?: boolean
  disabled?: boolean
  onClick: () => void
  children: ReactNode
}

function PageButton({ label, active, disabled, onClick, children }: PageButtonProps) {
  return (
    <button
      type="button"
      aria-label={label}
      aria-current={active ? 'page' : undefined}
      disabled={disabled}
      onClick={onClick}
      className={cn(
        'flex size-8 items-center justify-center rounded-md border text-[13px] font-medium',
        active
          ? 'border-brand-600 bg-brand-600 text-white'
          : 'border-line bg-surface text-ink-soft hover:bg-surface-muted disabled:opacity-40',
      )}
    >
      {children}
    </button>
  )
}
