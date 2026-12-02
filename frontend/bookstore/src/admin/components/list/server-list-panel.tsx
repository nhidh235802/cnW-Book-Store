import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useNavigation } from 'react-router'
import { Card } from '@/admin/components/ui/card'
import { DataTable, type Column, type RowSelection } from '@/admin/components/ui/data-table'
import { Select } from '@/admin/components/ui/form'
import { Pagination } from '@/admin/components/ui/pagination'
import { SearchInput } from '@/admin/components/ui/search-input'
import { Tabs } from '@/admin/components/ui/tabs'
import { cn } from '@/admin/lib/cn'
import { useListControls, type ListSpec, type ListState, type Option } from './server-list'

const SEARCH_DEBOUNCE_MS = 350

export interface TabOption extends Option {
  /** Số lượng cạnh nhãn tab (từ endpoint thống kê của backend). */
  count?: number
}

export interface FilterDef {
  key: string
  label: string
  /** Lựa chọn đầu tiên phải là "tất cả" với value ''. */
  options: readonly Option[]
}

interface ServerListPanelProps<T> {
  state: ListState
  spec: ListSpec
  rows: readonly T[]
  /** Tổng số dòng theo bộ lọc hiện tại (meta.total của backend). */
  total: number
  columns: readonly Column<T>[]
  getRowKey: (row: T) => string
  /** Danh từ số nhiều, vd. "books" → "Showing 1–10 of 42 books". */
  noun: string
  searchPlaceholder: string
  sorts: readonly Option[]
  tabs?: readonly TabOption[]
  filters?: readonly FilterDef[]
  /** Thay thế hàng tab mặc định (vd. tab dạng link Books / Categories / Authors). */
  header?: ReactNode
  /** Hiện khi có dòng được chọn (vd. thanh thao tác hàng loạt). */
  toolbar?: ReactNode
  selection?: RowSelection
  emptyMessage?: string
}

/**
 * Khung chuẩn của mọi trang danh sách: tab → tìm kiếm + lọc + sắp xếp → bảng → phân trang.
 * Chỉ hiển thị; mọi thay đổi đi qua URL (xem server-list.ts) nên dữ liệu luôn do backend lọc và phân trang.
 */
export function ServerListPanel<T>({
  state,
  spec,
  rows,
  total,
  columns,
  getRowKey,
  noun,
  searchPlaceholder,
  sorts,
  tabs,
  filters,
  header,
  toolbar,
  selection,
  emptyMessage,
}: ServerListPanelProps<T>) {
  const controls = useListControls(spec)
  const loading = useNavigation().state === 'loading'

  // Ô tìm kiếm: ô giữ chữ đang gõ (`draft`), dừng gõ mới đẩy lên URL. `q` trên URL chỉ đổi sau khi loader chạy xong,
  // nên không được lấy nó ghi đè lên ô trong lúc chờ (mất chữ đang gõ). Chỉ ghi đè khi `q` đổi từ nơi khác
  // (nút Back, topbar chuyển tới ?q=…): `sent` là giá trị chính ô này vừa đẩy lên.
  const [box, setBox] = useState<{ draft: string; seen: string; sent: string | null }>({
    draft: state.q,
    seen: state.q,
    sent: null,
  })
  if (state.q !== box.seen) {
    setBox({ draft: state.q === box.sent ? box.draft : state.q, seen: state.q, sent: null })
  }
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  // Rời trang khi còn chờ debounce thì hủy, nếu không lệnh đổi URL sẽ kéo người dùng quay lại.
  useEffect(() => () => clearTimeout(timer.current), [])

  function handleSearch(value: string) {
    setBox((current) => ({ ...current, draft: value }))
    clearTimeout(timer.current)
    timer.current = setTimeout(() => {
      setBox((current) => ({ ...current, sent: value.trim() }))
      controls.setQuery(value)
    }, SEARCH_DEBOUNCE_MS)
  }

  const headerContent =
    header ?? (tabs && <Tabs items={tabs} value={state.tab} onChange={controls.setTab} />)

  return (
    <Card>
      {headerContent && <div className="border-b border-line px-3">{headerContent}</div>}

      <div className="flex flex-wrap gap-3 px-3 py-3">
        <SearchInput
          className="min-w-56 flex-1"
          placeholder={searchPlaceholder}
          value={box.draft}
          // Backend nhận `q` tối đa 100 ký tự; dài hơn sẽ làm cả trang lỗi.
          maxLength={100}
          onChange={(event) => handleSearch(event.target.value)}
          aria-label={searchPlaceholder}
        />
        {filters?.map((filter) => (
          <Select
            key={filter.key}
            className="w-40"
            aria-label={filter.label}
            options={filter.options}
            value={state.filters[filter.key] ?? ''}
            onChange={(event) => controls.setFilter(filter.key, event.target.value)}
          />
        ))}
        <Select
          className="w-44"
          aria-label="Sort"
          options={sorts}
          value={state.sort}
          onChange={(event) => controls.setSort(event.target.value)}
        />
      </div>

      {toolbar}

      <div className={cn('transition-opacity', loading && 'opacity-60')}>
        <DataTable
          columns={columns}
          rows={rows}
          getRowKey={getRowKey}
          selection={selection}
          emptyMessage={emptyMessage}
        />
      </div>

      <Pagination
        page={state.page}
        pageSize={state.pageSize}
        total={total}
        noun={noun}
        onPageChange={controls.setPage}
        onPageSizeChange={controls.setPageSize}
      />
    </Card>
  )
}
