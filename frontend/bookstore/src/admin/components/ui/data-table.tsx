import type { ReactNode } from 'react'
import { cn } from '@/admin/lib/cn'

export interface Column<T> {
  /** Khóa duy nhất của cột (dùng làm React key). */
  key: string
  header: ReactNode
  render: (row: T) => ReactNode
  align?: 'left' | 'right'
  /** Class cho cả th và td của cột, vd. độ rộng "w-32". */
  className?: string
}

/** Chọn nhiều dòng (thao tác hàng loạt). `selected` chứa khóa dòng (getRowKey). */
export interface RowSelection {
  selected: ReadonlySet<string>
  onChange: (next: Set<string>) => void
}

interface DataTableProps<T> {
  columns: readonly Column<T>[]
  rows: readonly T[]
  getRowKey: (row: T) => string
  emptyMessage?: string
  selection?: RowSelection
}

const CHECKBOX_CLASSES = 'size-4 rounded border-line accent-brand-600'

/**
 * Bảng dữ liệu dùng chung. Mỗi trang chỉ cần khai báo mảng `columns`
 * thay vì tự viết <table>.
 */
export function DataTable<T>({
  columns,
  rows,
  getRowKey,
  emptyMessage = 'No results found.',
  selection,
}: DataTableProps<T>) {
  const keys = rows.map(getRowKey)
  const selectedOnPage = selection ? keys.filter((key) => selection.selected.has(key)).length : 0
  const allSelected = keys.length > 0 && selectedOnPage === keys.length

  function toggleAll() {
    if (!selection) return
    const next = new Set(selection.selected)
    for (const key of keys) {
      if (allSelected) next.delete(key)
      else next.add(key)
    }
    selection.onChange(next)
  }

  function toggleRow(key: string) {
    if (!selection) return
    const next = new Set(selection.selected)
    if (next.has(key)) next.delete(key)
    else next.add(key)
    selection.onChange(next)
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse text-left">
        <thead className="bg-surface-muted">
          <tr>
            {selection && (
              <th scope="col" className="w-10 py-3 pr-0 pl-6">
                <input
                  type="checkbox"
                  aria-label="Select all rows on this page"
                  className={CHECKBOX_CLASSES}
                  checked={allSelected}
                  ref={(input) => {
                    if (input) input.indeterminate = selectedOnPage > 0 && !allSelected
                  }}
                  onChange={toggleAll}
                />
              </th>
            )}
            {columns.map((column) => (
              <th
                key={column.key}
                scope="col"
                className={cn(
                  'px-4 py-3 text-xs font-medium whitespace-nowrap text-ink-muted first:pl-6 last:pr-6',
                  column.align === 'right' && 'text-right',
                  column.className,
                )}
              >
                {column.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 ? (
            <tr>
              <td colSpan={columns.length + (selection ? 1 : 0)} className="px-6 py-12 text-center text-ink-muted">
                {emptyMessage}
              </td>
            </tr>
          ) : (
            rows.map((row) => (
              <tr key={getRowKey(row)} className="border-t border-line hover:bg-surface-muted/60">
                {selection && (
                  <td className="w-10 py-3 pr-0 pl-6">
                    <input
                      type="checkbox"
                      aria-label="Select row"
                      className={CHECKBOX_CLASSES}
                      checked={selection.selected.has(getRowKey(row))}
                      onChange={() => toggleRow(getRowKey(row))}
                    />
                  </td>
                )}
                {columns.map((column) => (
                  <td
                    key={column.key}
                    className={cn(
                      'px-4 py-3 align-middle text-ink first:pl-6 last:pr-6',
                      column.align === 'right' && 'text-right',
                      column.className,
                    )}
                  >
                    {column.render(row)}
                  </td>
                ))}
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  )
}

/** Ô có tiêu đề + dòng phụ nhỏ, vd. "Atomic Habits / James Clear · BK-001". */
export function CellTitle({ title, subtitle }: { title: ReactNode; subtitle?: ReactNode }) {
  return (
    <div className="min-w-0">
      <div className="font-medium text-ink">{title}</div>
      {subtitle && <div className="mt-0.5 text-xs text-ink-muted">{subtitle}</div>}
    </div>
  )
}
