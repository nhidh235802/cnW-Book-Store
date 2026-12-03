import { useState } from 'react'
import { Outlet, useLoaderData, useNavigation } from 'react-router'
import type { adminLoader } from '@/admin/features/auth/loaders'
import { cn } from '@/admin/lib/cn'
import { Sidebar } from './sidebar'
import { Topbar } from './topbar'

/**
 * Khung chung của mọi trang quản trị: sidebar cố định bên trái,
 * topbar (breadcrumb + tìm kiếm) và vùng nội dung <Outlet />.
 */
export function AdminLayout() {
  const { admin } = useLoaderData<typeof adminLoader>()
  const [menuOpen, setMenuOpen] = useState(false)
  const isLoading = useNavigation().state === 'loading'

  return (
    <div className="flex min-h-screen">
      {/* Desktop: sidebar cố định */}
      <div className="sticky top-0 hidden h-screen shrink-0 lg:block">
        <Sidebar adminName={admin.fullName} adminAvatar={admin.avatarUrl} />
      </div>

      {/* Mobile: sidebar dạng ngăn kéo */}
      {menuOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <Sidebar adminName={admin.fullName} adminAvatar={admin.avatarUrl} onNavigate={() => setMenuOpen(false)} />
          <button
            type="button"
            aria-label="Close menu"
            className="flex-1 bg-ink/40"
            onClick={() => setMenuOpen(false)}
          />
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Thanh tiến trình mỏng khi loader của route đang chạy */}
        <div
          aria-hidden
          className={cn(
            'fixed inset-x-0 top-0 z-50 h-0.5 origin-left bg-brand-600 transition-transform duration-300',
            isLoading ? 'scale-x-75' : 'scale-x-0',
          )}
        />
        <Topbar adminName={admin.fullName} adminAvatar={admin.avatarUrl} onOpenMenu={() => setMenuOpen(true)} />
        <main className={cn('flex-1 px-4 py-8 transition-opacity lg:px-8', isLoading && 'opacity-60')}>
          <Outlet />
        </main>
      </div>
    </div>
  )
}
