import { useEffect, useId, useState, type KeyboardEvent } from 'react'
import { SearchInput } from '@/admin/components/ui/search-input'
import { cn } from '@/admin/lib/cn'
import { inventoryApi } from '../api'
import type { StockBook } from '../types'

const SEARCH_DEBOUNCE_MS = 300

/** Kết quả của đúng một từ khóa; `books` null = gọi lỗi. */
interface Result {
  query: string
  books: StockBook[] | null
  error?: string
}

/** Tìm sách sau khi ngừng gõ. Trả null khi chưa có kết quả cho đúng từ khóa hiện tại. */
function useBookSearch(query: string): Result | null {
  const [result, setResult] = useState<Result | null>(null)

  useEffect(() => {
    if (!query) return
    // Từ khóa đã đổi thì bỏ phản hồi cũ về muộn.
    let stale = false
    const timer = setTimeout(async () => {
      try {
        const books = await inventoryApi.search(query)
        if (!stale) setResult({ query, books })
      } catch (cause) {
        if (stale) return
        // Mất phiên: http ném redirect tới trang login (ngoài basename của router) → tải lại cả trang.
        const location = cause instanceof Response ? cause.headers.get('Location') : null
        if (location) window.location.assign(location)
        else setResult({ query, books: null, error: cause instanceof Error ? cause.message : 'Search failed.' })
      }
    }, SEARCH_DEBOUNCE_MS)
    return () => {
      stale = true
      clearTimeout(timer)
    }
  }, [query])

  return result?.query === query ? result : null
}

interface BookPickerProps {
  /** Id các sách đã có trong phiếu (không chọn lại được). */
  taken: ReadonlySet<string>
  onPick: (book: StockBook) => void
  disabled?: boolean
}

/** Ô tìm sách (tên hoặc tác giả) để thêm dòng vào phiếu nhập: ↑ ↓ Enter Esc. */
export function BookPicker({ taken, onPick, disabled }: BookPickerProps) {
  const [term, setTerm] = useState('')
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(0)
  const listId = useId()

  const query = term.trim()
  const result = useBookSearch(query)
  const books = result?.books?.filter((book) => !taken.has(book.id)) ?? []
  const expanded = open && query !== ''
  const activeIndex = Math.min(active, Math.max(books.length - 1, 0))
  const optionId = (id: string) => `${listId}-${id}`

  function pick(book: StockBook) {
    onPick(book)
    setTerm('')
    setActive(0)
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'Enter') {
      // Enter trong ô tìm không được gửi cả phiếu.
      event.preventDefault()
      if (expanded && books[activeIndex]) pick(books[activeIndex])
    } else if (event.key === 'Escape' && expanded) {
      event.preventDefault()
      setOpen(false)
    } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      setOpen(true)
      const step = event.key === 'ArrowDown' ? 1 : -1
      setActive(Math.max(0, Math.min(activeIndex + step, books.length - 1)))
    }
  }

  const status = !result
    ? 'Searching…'
    : (result.error ??
      (books.length > 0 ? null : result.books?.length ? 'Already on this import.' : 'No books match.'))

  return (
    <div
      className="relative"
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false)
      }}
    >
      <SearchInput
        placeholder="Add a book by title or author"
        aria-label="Add a book by title or author"
        role="combobox"
        aria-expanded={expanded}
        aria-controls={listId}
        aria-activedescendant={expanded && books[activeIndex] ? optionId(books[activeIndex].id) : undefined}
        autoComplete="off"
        maxLength={100}
        disabled={disabled}
        value={term}
        onChange={(event) => {
          setTerm(event.target.value)
          setOpen(true)
          setActive(0)
        }}
        onFocus={() => setOpen(true)}
        onClick={() => setOpen(true)}
        onKeyDown={handleKeyDown}
      />

      {expanded && (
        <div className="mt-1 overflow-hidden rounded-md border border-line bg-surface shadow-lg">
          {status && (
            <p role="status" className="px-3 py-3 text-sm text-ink-muted">
              {status}
            </p>
          )}
          <ul id={listId} role="listbox" aria-label="Books" className="max-h-64 overflow-y-auto">
            {books.map((book, index) => (
              <li
                key={book.id}
                id={optionId(book.id)}
                role="option"
                aria-selected={index === activeIndex}
                tabIndex={-1}
                className={cn(
                  'flex cursor-pointer items-center justify-between gap-3 px-3 py-2',
                  index === activeIndex ? 'bg-brand-50' : 'hover:bg-surface-muted',
                )}
                // mousedown (không phải click) để chọn trước khi ô nhập mất focus và đóng danh sách.
                onMouseDown={(event) => {
                  event.preventDefault()
                  pick(book)
                }}
                onMouseEnter={() => setActive(index)}
              >
                <span className="min-w-0">
                  <span className="block truncate text-sm font-medium text-ink">{book.title}</span>
                  <span className="block truncate text-xs text-ink-muted">{book.authorName}</span>
                </span>
                <span className="shrink-0 text-xs text-ink-muted">{book.stock} in stock</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}
