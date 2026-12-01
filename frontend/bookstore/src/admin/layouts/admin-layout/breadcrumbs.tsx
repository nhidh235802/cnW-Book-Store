import { Fragment } from 'react'
import { Link, useMatches } from 'react-router'
import { ChevronRight } from 'lucide-react'
import { getHandle } from '@/admin/app/route-handle'

/** Breadcrumb tự sinh từ `handle.crumb` của các route đang khớp. */
export function Breadcrumbs() {
  const crumbs = useMatches().flatMap((match) => {
    const { crumb } = getHandle(match)
    if (!crumb) return []
    return [{ path: match.pathname, label: typeof crumb === 'function' ? crumb(match) : crumb }]
  })

  return (
    <nav aria-label="Breadcrumb" className="flex min-w-0 items-center gap-2 text-sm">
      {crumbs.map((crumb, index) => {
        const isLast = index === crumbs.length - 1
        return (
          <Fragment key={crumb.path}>
            {index > 0 && <ChevronRight aria-hidden className="size-3.5 shrink-0 text-ink-muted" />}
            {isLast ? (
              <span aria-current="page" className="truncate text-ink-soft">
                {crumb.label}
              </span>
            ) : (
              <Link to={crumb.path} className="truncate text-brand-600 underline underline-offset-4">
                {crumb.label}
              </Link>
            )}
          </Fragment>
        )
      })}
    </nav>
  )
}
