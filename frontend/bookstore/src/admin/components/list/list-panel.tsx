import type { ReactNode } from 'react'
import { Card } from '@/admin/components/ui/card'
import { DataTable, type Column } from '@/admin/components/ui/data-table'
import { Select } from '@/admin/components/ui/form'
import { Pagination } from '@/admin/components/ui/pagination'
import { SearchInput } from '@/admin/components/ui/search-input'
import { Tabs } from '@/admin/components/ui/tabs'
import type { ListView } from './use-list-view'

interface ListPanelProps<T> {
  view: ListView<T>
  columns: readonly Column<T>[]
  getRowKey: (row: T) => string
  /** Danh từ số nhiều, vd. "books" → "Showing 1–5 of 5 books". */
  noun: string
  searchPlaceholder: string
  /** Hiện số lượng cạnh tên tab, vd. "Pending 12". */
  showTabCounts?: boolean
  /** Thay thế hàng tab mặc định (vd. tab dạng link Books / Categories / Authors). */
  header?: ReactNode
}

/**
 * Khung chuẩn của mọi trang danh sách theo Figma:
 * tab → thanh tìm kiếm + lọc + sắp xếp → bảng → phân trang.
 */
export function ListPanel<T>({
  view,
  columns,
  getRowKey,
  noun,
  searchPlaceholder,
  showTabCounts,
  header,
}: ListPanelProps<T>) {
  const { config } = view
  const tabs = config.tabs?.map((option) => ({
    value: option.value,
    label: option.label,
    count: showTabCounts ? view.tabCounts[option.value] : undefined,
  }))

  const headerContent = header ?? (tabs && <Tabs items={tabs} value={view.tab} onChange={view.setTab} />)

  return (
    <Card>
      {headerContent && <div className="border-b border-line px-3">{headerContent}</div>}

      <div className="flex flex-wrap gap-3 px-3 py-3">
        <SearchInput
          className="min-w-56 flex-1"
          placeholder={searchPlaceholder}
          value={view.query}
          onChange={(event) => view.setQuery(event.target.value)}
          aria-label={searchPlaceholder}
        />
        {config.filters && (
          <Select
            className="w-40"
            aria-label="Filter"
            options={config.filters}
            value={view.filter}
            onChange={(event) => view.setFilter(event.target.value)}
          />
        )}
        <Select
          className="w-40"
          aria-label="Sort"
          options={config.sorts}
          value={view.sort}
          onChange={(event) => view.setSort(event.target.value)}
        />
      </div>

      <DataTable columns={columns} rows={view.pageRows} getRowKey={getRowKey} />

      <Pagination
        page={view.page}
        pageSize={view.pageSize}
        total={view.total}
        noun={noun}
        onPageChange={view.setPage}
        onPageSizeChange={view.setPageSize}
      />
    </Card>
  )
}
