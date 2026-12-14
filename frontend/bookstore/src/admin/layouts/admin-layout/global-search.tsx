import { useEffect, useId, useRef, useState, type FormEvent, type KeyboardEvent } from 'react'
import { Link, useLocation, useMatches, useNavigate } from 'react-router'
import { Search } from 'lucide-react'
import { paths } from '@/admin/app/paths'
import { getHandle } from '@/admin/app/route-handle'
import { SearchInput } from '@/admin/components/ui/search-input'
import { MIN_SEARCH_LENGTH, searchApi } from '@/admin/features/search/api'
import type { SearchGroup } from '@/admin/features/search/types'
import { cn } from '@/admin/lib/cn'

const SEARCH_DEBOUNCE_MS = 300

/** Kết quả của đúng một từ khóa; `groups` null = gọi lỗi. */
interface Result {
  query: string
  groups: SearchGroup[] | null
  error?: string
}

/** Gọi tìm nhanh sau khi ngừng gõ. Trả null khi chưa có kết quả cho đúng từ khóa hiện tại. */
function useQuickSearch(query: string): Result | null {
  const [result, setResult] = useState<Result | null>(null)

  useEffect(() => {
    if (query.length < MIN_SEARCH_LENGTH) return
    // Từ khóa đã đổi thì bỏ phản hồi cũ về muộn.
    let stale = false
    const timer = setTimeout(async () => {
      try {
        const groups = await searchApi.search(query)
        if (!stale) setResult({ query, groups })
      } catch (cause) {
        if (stale) return
        // Mất phiên: http ném redirect tới trang login (ngoài basename của router) → tải lại cả trang.
        const location = cause instanceof Response ? cause.headers.get('Location') : null
        if (location) window.location.assign(location)
        else setResult({ query, groups: null, error: cause instanceof Error ? cause.message : 'Search failed.' })
      }
    }, SEARCH_DEBOUNCE_MS)
    return () => {
      stale = true
      clearTimeout(timer)
    }
  }, [query])

  return result?.query === query ? result : null
}

/**
 * Ô tìm kiếm trên topbar: gõ ≥ 2 ký tự hiện kết quả Books / Orders / Customers (↑ ↓ Enter Esc).
 * Enter khi chưa chọn dòng nào: lọc danh sách đang xem qua ?q= (handle.searchable), ngược lại sang danh sách sách.
 * Dưới `md` ô tìm kiếm ẩn sau một nút, mở ra ngay dưới topbar.
 */
export function GlobalSearch() {
  const navigate = useNavigate()
  const location = useLocation()
  const matches = useMatches()
  const [term, setTerm] = useState('')
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(-1)
  const [barOpen, setBarOpen] = useState(false)
  const formRef = useRef<HTMLFormElement>(null)
  const listId = useId()

  useEffect(() => {
    if (barOpen) formRef.current?.querySelector('input')?.focus()
  }, [barOpen])

  const query = term.trim()
  const result = useQuickSearch(query)
  const hits = result?.groups?.flatMap((group) => group.hits) ?? []
  const expanded = open && query.length >= MIN_SEARCH_LENGTH
  const activeHit = expanded ? hits[active] : undefined
  const optionId = (id: string) => `${listId}-${id}`

  const currentIsSearchable = matches.some((match) => getHandle(match).searchable)

  function reset() {
    setTerm('')
    setOpen(false)
    setActive(-1)
    setBarOpen(false)
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    if (activeHit) {
      navigate(activeHit.to)
    } else {
      if (!query) return
      const target = currentIsSearchable ? location.pathname : paths.books
      navigate(`${target}?q=${encodeURIComponent(query)}`)
    }
    reset()
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'Escape' && expanded) {
      // Ô type=search tự xóa chữ khi bấm Esc; lần đầu chỉ đóng danh sách.
      event.preventDefault()
      setOpen(false)
      setActive(-1)
    } else if (event.key === 'Escape') {
      setBarOpen(false)
    } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      setOpen(true)
      if (hits.length === 0) return
      const step = event.key === 'ArrowDown' ? 1 : -1
      // -1 (không chọn gì) cũng là một vị trí trong vòng.
      const next = ((active + 1 + step + hits.length + 1) % (hits.length + 1)) - 1
      setActive(next)
      if (next >= 0) document.getElementById(optionId(hits[next].id))?.scrollIntoView({ block: 'nearest' })
    }
  }

  const status = !result
    ? 'Searching…'
    : (result.error ?? (hits.length === 0 ? 'No books, orders or customers match.' : null))

  return (
    <>
      <button
        type="button"
        aria-label="Open search"
        aria-expanded={barOpen}
        // Không lấy focus khỏi ô tìm kiếm, để blur không đóng thanh trước khi click chạy.
        onMouseDown={(event) => event.preventDefault()}
        onClick={() => setBarOpen((value) => !value)}
        className="rounded-md p-2 text-ink-soft hover:bg-surface-muted md:hidden"
      >
        <Search className="size-5" />
      </button>
      <form
        ref={formRef}
        role="search"
        onSubmit={handleSubmit}
        onBlur={(event) => {
          if (event.currentTarget.contains(event.relatedTarget)) return
          setOpen(false)
          setBarOpen(false)
        }}
        className={cn(
          'w-full md:relative md:block md:max-w-sm',
          barOpen ? 'absolute inset-x-0 top-full border-b border-line bg-surface p-3 md:inset-auto md:border-0 md:p-0' : 'hidden',
        )}
      >
        <SearchInput
          appearance="filled"
          placeholder="Search books, orders, customers..."
          aria-label="Search"
          role="combobox"
          aria-expanded={expanded}
          aria-controls={listId}
          aria-activedescendant={activeHit ? optionId(activeHit.id) : undefined}
          autoComplete="off"
          maxLength={100}
          value={term}
          onChange={(event) => {
            setTerm(event.target.value)
            setOpen(true)
            setActive(-1)
          }}
          onFocus={() => setOpen(true)}
          // Sau Esc ô vẫn đang focus: bấm lại vào ô thì mở lại danh sách.
          onClick={() => setOpen(true)}
          onKeyDown={handleKeyDown}
        />

        {expanded && (
          // Giữ focus ở ô tìm kiếm khi bấm chuột vào danh sách, để blur không đóng nó trước khi click xảy ra.
          <div
            onMouseDown={(event) => event.preventDefault()}
            className="absolute top-full right-0 z-30 mt-1 w-full overflow-hidden rounded-xl border border-line bg-surface shadow-lg"
          >
            {status && (
              <p role="status" className="px-3 py-3 text-sm text-ink-muted">
                {status}
              </p>
            )}
            <div id={listId} role="listbox" aria-label="Search results" className="max-h-[60vh] overflow-y-auto">
              {result?.groups?.map((group) => (
                <div key={group.label} role="group" aria-label={group.label}>
                  <p aria-hidden className="bg-surface-muted px-3 py-1.5 text-xs font-medium text-ink-muted">
                    {group.label}
                  </p>
                  {group.hits.map((hit) => (
                    <Link
                      key={hit.id}
                      id={optionId(hit.id)}
                      to={hit.to}
                      role="option"
                      aria-selected={activeHit?.id === hit.id}
                      tabIndex={-1}
                      onClick={reset}
                      className={cn(
                        'flex items-center justify-between gap-3 px-3 py-2 hover:bg-surface-muted',
                        activeHit?.id === hit.id && 'bg-brand-100',
                      )}
                    >
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-medium text-ink">{hit.title}</span>
                        <span className="block truncate text-xs text-ink-muted">{hit.detail}</span>
                      </span>
                      <span className="shrink-0 text-xs text-ink-muted">{hit.note}</span>
                    </Link>
                  ))}
                </div>
              ))}
            </div>
            <p className="border-t border-line px-3 py-2 text-xs text-ink-muted">
              Press Enter to search {currentIsSearchable ? 'this list' : 'all books'}
            </p>
          </div>
        )}
      </form>
    </>
  )
}
