import { redirect, useSearchParams } from 'react-router'
import type { PageMeta } from '@/admin/lib/http'

/**
 * Danh sách phân trang phía server. Toàn bộ trạng thái (từ khóa, tab, bộ lọc, sắp xếp, trang) nằm trên URL:
 *
 *   loader  → readListState(request, SPEC) → gọi API bằng http.getPage(...) → trả { rows, meta, state }
 *   trang   → <ServerListPanel state=… spec=… /> đổi URL qua useListControls → loader chạy lại
 *
 * Nhờ vậy link chia sẻ được, F5 giữ nguyên bộ lọc, và nút Back hoạt động.
 */

export interface Option {
  value: string
  label: string
}

export const PAGE_SIZES = [5, 10, 20, 50] as const
export const DEFAULT_PAGE_SIZE = 10

/** Khai báo những gì URL của một danh sách được phép mang. Phần tử đầu của `tabs` và `sorts` là mặc định. */
export interface ListSpec {
  tabs?: readonly string[]
  /** Tên các tham số lọc dạng dropdown (giá trị rỗng = "tất cả"). */
  filters?: readonly string[]
  sorts: readonly string[]
  pageSize?: number
}

export interface ListState {
  q: string
  tab: string
  filters: Record<string, string>
  sort: string
  page: number
  pageSize: number
}

/** Đọc và kiểm tra tham số danh sách từ URL (giá trị lạ → quay về mặc định). */
export function readListState(request: Request, spec: ListSpec): ListState {
  const params = new URL(request.url).searchParams
  const get = (key: string) => params.get(key) ?? ''

  const tab = spec.tabs?.includes(get('tab')) ? get('tab') : (spec.tabs?.[0] ?? '')
  const sort = spec.sorts.includes(get('sort')) ? get('sort') : spec.sorts[0]
  const size = Number(get('size'))
  const pageSize = (PAGE_SIZES as readonly number[]).includes(size) ? size : (spec.pageSize ?? DEFAULT_PAGE_SIZE)
  const page = Math.max(1, Math.trunc(Number(get('page'))) || 1)
  const filters = Object.fromEntries((spec.filters ?? []).map((key) => [key, get(key)]))

  return { q: get('q').trim(), tab, filters, sort, page, pageSize }
}

/** `q`, `page`, `limit` cho API (bỏ `q` rỗng). Mỗi module tự thêm `sort`, `status`… theo tên tham số của backend. */
export function pagingQuery(state: ListState) {
  return { q: state.q || undefined, page: state.page, limit: state.pageSize }
}

/**
 * Đang ở trang vượt quá tổng số trang (vd. vừa xóa dòng cuối của trang cuối) → trả redirect về trang cuối.
 * Dùng trong loader: `const back = pageRedirect(request, page.meta); if (back) throw back`.
 */
export function pageRedirect(request: Request, meta: PageMeta): Response | null {
  if (meta.totalPages < 1 || meta.page <= meta.totalPages) return null
  const url = new URL(request.url)
  if (meta.totalPages === 1) url.searchParams.delete('page')
  else url.searchParams.set('page', String(meta.totalPages))
  return redirect(url.toString())
}

type Patch = Record<string, string | number | null | undefined>

/** Hàm đổi URL của danh sách. Đổi bất kỳ điều kiện nào ngoài `page` đều quay về trang 1. */
export function useListControls(spec: ListSpec) {
  const [, setSearchParams] = useSearchParams()
  const defaultSize = spec.pageSize ?? DEFAULT_PAGE_SIZE

  function update(patch: Patch, { keepPage = false, replace = true } = {}) {
    setSearchParams(
      (previous) => {
        const next = new URLSearchParams(previous)
        for (const [key, value] of Object.entries(patch)) {
          if (value === null || value === undefined || value === '') next.delete(key)
          else next.set(key, String(value))
        }
        if (!keepPage) next.delete('page')
        return next
      },
      { replace },
    )
  }

  return {
    setQuery: (value: string) => update({ q: value.trim() }),
    setTab: (value: string) => update({ tab: value === spec.tabs?.[0] ? null : value }),
    setFilter: (key: string, value: string) => update({ [key]: value }),
    setSort: (value: string) => update({ sort: value === spec.sorts[0] ? null : value }),
    setPage: (page: number) => update({ page: page <= 1 ? null : page }, { keepPage: true, replace: false }),
    setPageSize: (size: number) => update({ size: size === defaultSize ? null : size }),
  }
}
