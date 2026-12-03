import { useState } from 'react'
import { NavLink } from 'react-router'
import { LogOut } from 'lucide-react'
import { Avatar } from '@/admin/components/ui/avatar'
import { cn } from '@/admin/lib/cn'
import { leaveToLogin, session } from '@/admin/lib/http'
import { NAV_GROUPS } from './nav-items'

interface SidebarProps {
  adminName: string
  adminAvatar: string | null
  /** Gọi khi bấm một mục menu (để đóng sidebar trên mobile). */
  onNavigate?: () => void
}

export function Sidebar({ adminName, adminAvatar, onNavigate }: SidebarProps) {
  return (
    <aside className="flex h-full w-64 flex-col bg-sidebar px-3 py-5 text-white">
      <div className="px-2">
        <p className="text-lg font-bold tracking-wide">BOOKSTORE</p>
        <p className="mt-1 text-xs text-white/60">Store administration</p>
      </div>

      <nav aria-label="Main" className="mt-8 flex-1 space-y-6 overflow-y-auto">
        {NAV_GROUPS.map((group, index) => (
          <ul key={index} className="space-y-1">
            {group.map(({ to, label, icon: Icon, end }) => (
              <li key={to}>
                <NavLink
                  to={to}
                  end={end}
                  onClick={onNavigate}
                  className={({ isActive }) =>
                    cn(
                      'flex items-center gap-3 rounded-md px-3 py-2.5 text-sm font-medium transition-colors',
                      isActive ? 'bg-brand-50 text-brand-700' : 'text-white/85 hover:bg-sidebar-muted hover:text-white',
                    )
                  }
                >
                  <Icon aria-hidden className="size-4" />
                  {label}
                </NavLink>
              </li>
            ))}
          </ul>
        ))}
      </nav>

      <div className="mt-4 flex items-center gap-3 rounded-lg bg-sidebar-muted px-3 py-3">
        <Avatar name={adminName} src={adminAvatar} />
        <div className="min-w-0">
          <p className="truncate text-sm font-medium">{adminName}</p>
          <p className="truncate text-xs text-white/60">Administrator</p>
        </div>
        <SignOutButton />
      </div>
    </aside>
  )
}

function SignOutButton() {
  const [pending, setPending] = useState(false)
  const [failed, setFailed] = useState(false)

  async function handleClick() {
    setPending(true)
    setFailed(false)
    try {
      await session.logout()
      leaveToLogin()
    } catch (cause) {
      // Phiên đã hết sẵn → cũng coi như đã đăng xuất.
      if (cause instanceof Response) leaveToLogin()
      else setFailed(true)
    } finally {
      setPending(false)
    }
  }

  const label = failed ? 'Sign out failed, try again' : 'Sign out'
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      disabled={pending}
      onClick={handleClick}
      className={cn('ml-auto rounded-md p-2 hover:text-white', failed ? 'text-danger-bg' : 'text-white/60')}
    >
      <LogOut className="size-4" />
    </button>
  )
}
