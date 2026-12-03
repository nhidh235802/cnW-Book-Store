import { useEffect, useId, useRef, useState } from 'react'
import { Link, useLocation, useRevalidator } from 'react-router'
import { Bell } from 'lucide-react'
import { Badge } from '@/admin/components/ui/badge'
import { notificationsApi } from '@/admin/features/notifications/api'
import type { PendingWork } from '@/admin/features/notifications/types'
import { cn } from '@/admin/lib/cn'
import { formatNumber } from '@/admin/lib/format'

const REFRESH_MS = 60_000

/**
 * Việc đang chờ, tải lại khi chuyển trang, sau mỗi thao tác ghi (route revalidate) và mỗi 60 giây.
 * Tab bị ẩn thì ngừng hỏi, hiện lại thì hỏi ngay.
 * Gọi lỗi (kể cả mất phiên) thì giữ số cũ: không đẩy admin ra khỏi trang đang làm dở chỉ vì một lần hỏi nền.
 */
function usePendingWork() {
  const { key } = useLocation()
  const revalidation = useRevalidator().state
  const [tick, setTick] = useState(0)
  const [work, setWork] = useState<PendingWork | null>(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    const refresh = () => {
      if (!document.hidden) setTick((value) => value + 1)
    }
    const timer = setInterval(refresh, REFRESH_MS)
    document.addEventListener('visibilitychange', refresh)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', refresh)
    }
  }, [])

  useEffect(() => {
    // Đang tải lại dữ liệu sau một thao tác: đợi xong rồi mới hỏi.
    if (revalidation !== 'idle') return
    let stale = false
    notificationsApi.pending().then(
      (result) => {
        if (stale) return
        setWork(result)
        setFailed(false)
      },
      () => {
        if (!stale) setFailed(true)
      },
    )
    return () => {
      stale = true
    }
  }, [key, revalidation, tick])

  return { work, failed }
}

/** Chuông trên topbar: tổng số việc đang chờ, bấm để xem từng loại và mở danh sách đã lọc. */
export function NotificationBell() {
  const { work, failed } = usePendingWork()
  const [open, setOpen] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)
  const buttonRef = useRef<HTMLButtonElement>(null)
  const panelId = useId()
  const total = work?.total ?? 0

  // Đóng khi bấm ra ngoài hoặc Esc. Không dựa vào blur: Safari không focus nút khi bấm chuột.
  useEffect(() => {
    if (!open) return
    const onPointerDown = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false)
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      setOpen(false)
      buttonRef.current?.focus()
    }
    document.addEventListener('pointerdown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [open])

  const status = !work ? (failed ? 'Couldn’t load notifications.' : 'Loading…') : total === 0 ? 'Nothing is waiting.' : null

  return (
    <div
      ref={rootRef}
      // Tab ra khỏi chuông thì đóng.
      onBlur={(event) => {
        if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) setOpen(false)
      }}
      className="relative shrink-0"
    >
      <button
        ref={buttonRef}
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-label={total > 0 ? `Notifications: ${total} waiting` : 'Notifications'}
        aria-expanded={open}
        aria-controls={panelId}
        className="relative rounded-md p-2 text-ink-soft hover:bg-surface-muted"
      >
        <Bell className="size-5" />
        {total > 0 && (
          <span
            aria-hidden
            className="absolute top-0 right-0 min-w-4 rounded-full bg-danger-fg px-1 text-center text-[10px] leading-4 font-semibold text-white"
          >
            {total > 99 ? '99+' : total}
          </span>
        )}
      </button>

      <div
        id={panelId}
        hidden={!open}
        className="absolute top-full right-0 z-30 mt-1 w-64 overflow-hidden rounded-md border border-line bg-surface shadow-lg"
      >
        <p className="border-b border-line px-3 py-2 text-sm font-medium text-ink">Notifications</p>
        {status && (
          <p role="status" className="px-3 py-2 text-sm text-ink-muted">
            {status}
          </p>
        )}
        {work && (
          <ul>
            {work.items.map((item) => (
              <li key={item.to}>
                <Link
                  to={item.to}
                  onClick={() => setOpen(false)}
                  className="flex items-center justify-between gap-3 px-3 py-2 hover:bg-surface-muted"
                >
                  <span className={cn('text-sm', item.count > 0 ? 'font-medium text-ink' : 'text-ink-muted')}>
                    {item.label}
                  </span>
                  <Badge tone={item.count > 0 ? 'warning' : 'neutral'}>{formatNumber(item.count)}</Badge>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}
