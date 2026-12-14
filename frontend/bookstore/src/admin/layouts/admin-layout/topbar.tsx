import { Menu } from 'lucide-react'
import { Avatar } from '@/admin/components/ui/avatar'
import { Breadcrumbs } from './breadcrumbs'
import { GlobalSearch } from './global-search'
import { NotificationBell } from './notification-bell'

interface TopbarProps {
  adminName: string
  adminAvatar: string | null
  onOpenMenu: () => void
}

export function Topbar({ adminName, adminAvatar, onOpenMenu }: TopbarProps) {
  return (
    <header className="sticky top-0 z-20 flex h-16 items-center gap-1 border-b border-line bg-surface px-2 sm:gap-4 sm:px-4 lg:px-8">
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

      <NotificationBell />

      <div className="hidden items-center gap-2 sm:flex">
        <Avatar name={adminName} src={adminAvatar} />
        <span className="max-w-40 truncate text-sm font-medium text-ink">{adminName}</span>
      </div>
    </header>
  )
}
