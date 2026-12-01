import { useState } from 'react'
import { useSearchParams } from 'react-router'

/** Một lựa chọn tab/bộ lọc. Không có `predicate` = "tất cả". */
export interface ListOption<T> {
  value: string
  label: string
  predicate?: (row: T) => boolean
}

export interface SortOption<T> {
  value: string
  label: string
  compare: (a: T, b: T) => number
}

export interface ListViewConfig<T> {
  /** Chuỗi để tìm kiếm trong một dòng (tên, mã, email...). */
  searchText: (row: T) => string
  /** Tab phía trên bảng (vd. All / Processing / Shipped). */
  tabs?: readonly ListOption<T>[]
  /** Dropdown lọc (vd. All statuses / Active / Inactive). */
  filters?: readonly ListOption<T>[]
  /** Dropdown sắp xếp – phần tử đầu tiên là mặc định. */
  sorts: readonly SortOption<T>[]
  initialPageSize?: number
}

export type ListView<T> = ReturnType<typeof useListView<T>>

function matches<T>(option: ListOption<T> | undefined, row: T): boolean {
  return option?.predicate ? option.predicate(row) : true
}

/**
 * Toàn bộ logic của một trang danh sách: tìm kiếm, tab, lọc, sắp xếp, phân trang.
 * Lọc ở phía client trên dữ liệu đã tải. Khi backend hỗ trợ phân trang,
 * chỉ cần thay phần tính `filtered`/`pageRows` bằng query lên server.
 *
 * Từ khóa tìm kiếm được lưu trên URL (?q=...) để có thể chia sẻ link
 * và để ô tìm kiếm trên topbar điều hướng tới đúng kết quả.
 */
export function useListView<T>(rows: readonly T[], config: ListViewConfig<T>) {
  const [searchParams, setSearchParams] = useSearchParams()
  const query = searchParams.get('q') ?? ''

  const [tab, setTabState] = useState(config.tabs?.[0]?.value ?? '')
  const [filter, setFilterState] = useState(config.filters?.[0]?.value ?? '')
  const [sort, setSort] = useState(config.sorts[0].value)
  const [page, setPage] = useState(1)
  const [pageSize, setPageSizeState] = useState(config.initialPageSize ?? 10)

  // Đổi điều kiện lọc → quay về trang 1.
  function setQuery(value: string) {
    setSearchParams(
      (params) => {
        if (value) params.set('q', value)
        else params.delete('q')
        return params
      },
      { replace: true },
    )
    setPage(1)
  }
  function setTab(value: string) {
    setTabState(value)
    setPage(1)
  }
  function setFilter(value: string) {
    setFilterState(value)
    setPage(1)
  }
  function setPageSize(value: number) {
    setPageSizeState(value)
    setPage(1)
  }

  const activeTab = config.tabs?.find((option) => option.value === tab)
  const activeFilter = config.filters?.find((option) => option.value === filter)
  const activeSort = config.sorts.find((option) => option.value === sort) ?? config.sorts[0]
  const needle = query.trim().toLowerCase()

  const filtered = rows
    .filter((row) => matches(activeTab, row))
    .filter((row) => matches(activeFilter, row))
    .filter((row) => !needle || config.searchText(row).toLowerCase().includes(needle))
    .sort(activeSort.compare)

  const pageCount = Math.max(1, Math.ceil(filtered.length / pageSize))
  const currentPage = Math.min(page, pageCount)
  const pageRows = filtered.slice((currentPage - 1) * pageSize, currentPage * pageSize)

  const tabCounts = Object.fromEntries(
    (config.tabs ?? []).map((option) => [option.value, rows.filter((row) => matches(option, row)).length]),
  )

  return {
    config,
    query,
    setQuery,
    tab,
    setTab,
    tabCounts,
    filter,
    setFilter,
    sort,
    setSort,
    page: currentPage,
    setPage,
    pageSize,
    setPageSize,
    total: filtered.length,
    pageRows,
  }
}

// ---- Helper tạo hàm so sánh cho SortOption ----

export function byText<T>(get: (row: T) => string) {
  return (a: T, b: T) => get(a).localeCompare(get(b))
}

/** Sắp xếp giảm dần (mới nhất / lớn nhất trước). Dùng được cho số và chuỗi ISO date. */
export function byDesc<T>(get: (row: T) => number | string) {
  return (a: T, b: T) => {
    const x = get(a)
    const y = get(b)
    return x < y ? 1 : x > y ? -1 : 0
  }
}

export function byAsc<T>(get: (row: T) => number | string) {
  const desc = byDesc(get)
  return (a: T, b: T) => -desc(a, b)
}
