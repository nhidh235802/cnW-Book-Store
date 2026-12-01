import type { ReactNode } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { cn } from '@/admin/lib/cn'
import { Select } from './form'

const PAGE_SIZE_OPTIONS = [5, 10, 20, 50].map((size) => ({
  value: String(size),
  label: String(size),
}))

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
    <div className="flex flex-wrap items-center justify-between gap-4 border-t border-line px-6 py-3">
      <p className="text-[13px] text-ink-muted">
        Showing {from}–{to} of {total} {noun}
      </p>

      <div className="flex items-center gap-4">
        <label className="flex items-center gap-2 text-[13px] text-ink-muted">
          Per page
          <Select
            className="h-9 w-20"
            options={PAGE_SIZE_OPTIONS}
            value={String(pageSize)}
            onChange={(event) => onPageSizeChange(Number(event.target.value))}
          />
        </label>

        <nav aria-label="Pagination" className="flex items-center gap-1">
          <PageButton label="Previous page" disabled={page <= 1} onClick={() => onPageChange(page - 1)}>
            <ChevronLeft className="size-4" />
          </PageButton>
          {Array.from({ length: pageCount }, (_, index) => index + 1).map((number) => (
            <PageButton
              key={number}
              label={`Page ${number}`}
              active={number === page}
              onClick={() => onPageChange(number)}
            >
              {number}
            </PageButton>
          ))}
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
