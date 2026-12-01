import { useState, type FormEvent } from 'react'
import { useLocation, useMatches, useNavigate } from 'react-router'
import { Bell, Menu } from 'lucide-react'
import { paths } from '@/admin/app/paths'
import { getHandle } from '@/admin/app/route-handle'
import { Avatar } from '@/admin/components/ui/avatar'
import { SearchInput } from '@/admin/components/ui/search-input'
import { Breadcrumbs } from './breadcrumbs'

interface TopbarProps {
  adminName: string
  onOpenMenu: () => void
}

export function Topbar({ adminName, onOpenMenu }: TopbarProps) {
  return (
    <header className="sticky top-0 z-20 flex h-16 items-center gap-4 border-b border-line bg-surface px-4 lg:px-8">
      <button
        type="button"
        onClick={onOpenMenu}
        aria-label="Open menu"
        className="rounded-md p-2 text-ink-soft hover:bg-surface-muted lg:hidden"
      >
        <Menu className="size-5" />
      </button>

      <div className="min-w-0 flex-1">
        <Breadcrumbs />
      </div>

      <GlobalSearch />

      <button
        type="button"
        aria-label="Notifications"
        className="relative rounded-md p-2 text-ink-soft hover:bg-surface-muted"
      >
        <Bell className="size-5" />
        <span className="absolute top-1.5 right-1.5 size-2 rounded-full bg-danger-fg" />
      </button>

      <div className="hidden items-center gap-2 sm:flex">
        <Avatar name={adminName} />
        <span className="text-sm font-medium text-ink">Administrator</span>
      </div>
    </header>
  )
}

/**
 * Ô tìm kiếm chung: nếu đang ở trang danh sách (handle.searchable) thì lọc ngay
 * tại trang đó qua ?q=, ngược lại chuyển sang danh sách sách.
 */
function GlobalSearch() {
  const navigate = useNavigate()
  const location = useLocation()
  const matches = useMatches()
  const [term, setTerm] = useState('')

  const currentIsSearchable = matches.some((match) => getHandle(match).searchable)

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    const query = term.trim()
    if (!query) return
    const target = currentIsSearchable ? location.pathname : paths.books
    navigate(`${target}?q=${encodeURIComponent(query)}`)
    setTerm('')
  }

  return (
    <form role="search" onSubmit={handleSubmit} className="hidden w-full max-w-sm md:block">
      <SearchInput
        appearance="filled"
        placeholder="Search books, orders, customers..."
        aria-label="Search"
        value={term}
        onChange={(event) => setTerm(event.target.value)}
      />
    </form>
  )
}
