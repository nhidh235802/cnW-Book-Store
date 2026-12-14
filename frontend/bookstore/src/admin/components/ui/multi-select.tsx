import { useId, useRef, useState, type KeyboardEvent } from 'react'
import { ChevronDown, X } from 'lucide-react'
import { cn } from '@/admin/lib/cn'
import type { SelectOption } from './form'

interface MultiSelectProps {
  options: readonly SelectOption[]
  /** Giá trị đã chọn, theo thứ tự. Phần tử đầu là mục chính ("Primary"). */
  value: readonly string[]
  onChange: (next: string[]) => void
  /** Số lựa chọn tối đa (khớp giới hạn của backend). */
  max?: number
  /** Danh từ số ít, dùng cho nhãn truy cập và thông báo, vd. "author". */
  noun: string
  placeholder?: string
  invalid?: boolean
  disabled?: boolean
}

const fold = (text: string) =>
  text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[đĐ]/g, 'd')
    .toLowerCase()

/**
 * Chọn nhiều mục có tìm kiếm (không phân biệt dấu). Mục đầu tiên là mục chính: bấm vào tên một mục khác để đưa nó lên đầu.
 *
 *   <MultiSelect noun="author" options={authors} value={ids} onChange={setIds} max={10} />
 */
export function MultiSelect({
  options,
  value,
  onChange,
  max = 10,
  noun,
  placeholder = `Add ${noun}`,
  invalid,
  disabled,
}: MultiSelectProps) {
  const listId = useId()
  const root = useRef<HTMLDivElement>(null)
  const input = useRef<HTMLInputElement>(null)
  const [open, setOpen] = useState(false)
  const [search, setSearch] = useState('')
  const [active, setActive] = useState(0)

  const byValue = new Map(options.map((option) => [option.value, option.label]))
  const atLimit = value.length >= max
  const needle = fold(search.trim())
  const available = options.filter((option) => !value.includes(option.value) && fold(option.label).includes(needle))
  const activeIndex = Math.min(active, Math.max(available.length - 1, 0))

  function add(id: string) {
    if (atLimit) return
    onChange([...value, id])
    setSearch('')
    setActive(0)
    input.current?.focus()
  }

  function remove(id: string) {
    onChange(value.filter((item) => item !== id))
  }

  function makePrimary(id: string) {
    onChange([id, ...value.filter((item) => item !== id)])
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      setOpen(true)
      setActive(Math.min(activeIndex + 1, available.length - 1))
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      setActive(Math.max(activeIndex - 1, 0))
    } else if (event.key === 'Enter') {
      // Enter chỉ chọn mục khi danh sách đang mở — nếu không, để form submit như bình thường.
      if (open && available[activeIndex]) {
        event.preventDefault()
        add(available[activeIndex].value)
      }
    } else if (event.key === 'Escape') {
      if (open) {
        event.stopPropagation()
        setOpen(false)
      }
    } else if (event.key === 'Backspace' && search === '' && value.length > 0) {
      remove(value[value.length - 1])
    }
  }

  return (
    <div
      ref={root}
      className="relative"
      onBlur={(event) => {
        if (!root.current?.contains(event.relatedTarget)) setOpen(false)
      }}
    >
      <div
        aria-invalid={invalid ? true : undefined}
        className={cn(
          'flex min-h-10 w-full flex-wrap items-center gap-1.5 rounded-md border border-line bg-surface px-2 py-1.5',
          'focus-within:border-brand-600 focus-within:ring-2 focus-within:ring-brand-100',
          invalid && 'border-danger-fg ring-danger-bg',
          disabled && 'bg-surface-muted',
        )}
        onClick={() => !disabled && input.current?.focus()}
      >
        {value.map((id, index) => (
          <span
            key={id}
            className="inline-flex max-w-full items-center gap-1 rounded bg-brand-50 py-0.5 pr-1 pl-2 text-[13px] text-ink"
          >
            <button
              type="button"
              disabled={disabled || index === 0}
              title={index === 0 ? `Primary ${noun}` : `Make primary ${noun}`}
              className="truncate text-left enabled:hover:underline"
              onClick={() => makePrimary(id)}
            >
              {byValue.get(id) ?? id}
            </button>
            {index === 0 && value.length > 1 && (
              <span className="rounded bg-brand-100 px-1 text-[10px] font-medium text-brand-700 uppercase">Primary</span>
            )}
            <button
              type="button"
              disabled={disabled}
              aria-label={`Remove ${byValue.get(id) ?? noun}`}
              className="rounded p-0.5 text-ink-muted hover:bg-brand-100 hover:text-ink"
              onClick={() => remove(id)}
            >
              <X aria-hidden className="size-3.5" />
            </button>
          </span>
        ))}
        <input
          ref={input}
          role="combobox"
          aria-expanded={open}
          aria-controls={listId}
          aria-label={`Search ${noun}`}
          autoComplete="off"
          disabled={disabled || atLimit}
          className="min-w-24 flex-1 bg-transparent px-1 text-sm outline-none placeholder:text-ink-muted/80 disabled:cursor-not-allowed"
          placeholder={atLimit ? `Up to ${max}` : value.length === 0 ? placeholder : ''}
          value={search}
          onChange={(event) => {
            setSearch(event.target.value)
            setActive(0)
            setOpen(true)
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={handleKeyDown}
        />
        <ChevronDown aria-hidden className="pointer-events-none ml-auto size-4 shrink-0 text-ink-muted" />
      </div>

      {open && !atLimit && (
        <ul
          id={listId}
          role="listbox"
          className="absolute z-20 mt-1 max-h-56 w-full overflow-auto rounded-xl border border-line bg-surface p-1 shadow-lg"
        >
          {available.length === 0 ? (
            <li className="px-3 py-2 text-sm text-ink-muted">No {noun} found.</li>
          ) : (
            available.map((option, index) => (
              <li
                key={option.value}
                role="option"
                aria-selected={index === activeIndex}
                tabIndex={-1}
                className={cn(
                  'cursor-pointer rounded-lg px-3 py-2 text-sm text-ink',
                  index === activeIndex ? 'bg-brand-50' : 'hover:bg-surface-muted',
                )}
                // mousedown (không phải click) để chọn trước khi ô nhập mất focus và đóng danh sách.
                onMouseDown={(event) => {
                  event.preventDefault()
                  add(option.value)
                }}
                onMouseEnter={() => setActive(index)}
              >
                {option.label}
              </li>
            ))
          )}
        </ul>
      )}
    </div>
  )
}
