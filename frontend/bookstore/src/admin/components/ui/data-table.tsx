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

interface DataTableProps<T> {
  columns: readonly Column<T>[]
  rows: readonly T[]
  getRowKey: (row: T) => string
  emptyMessage?: string
}

/**
 * Bảng dữ liệu dùng chung. Mỗi trang chỉ cần khai báo mảng `columns`
 * thay vì tự viết <table>.
 */
export function DataTable<T>({ columns, rows, getRowKey, emptyMessage = 'No results found.' }: DataTableProps<T>) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse text-left">
        <thead className="bg-surface-muted">
          <tr>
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
              <td colSpan={columns.length} className="px-6 py-12 text-center text-ink-muted">
                {emptyMessage}
              </td>
            </tr>
          ) : (
            rows.map((row) => (
              <tr key={getRowKey(row)} className="border-t border-line hover:bg-surface-muted/60">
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
