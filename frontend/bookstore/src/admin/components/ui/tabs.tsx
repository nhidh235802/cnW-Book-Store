import { NavLink } from 'react-router'
import { cn } from '@/admin/lib/cn'

const LIST_CLASSES = 'flex gap-1 overflow-x-auto overflow-y-hidden'

function tabClasses(active: boolean) {
  return cn(
    '-mb-px border-b-2 px-2.5 py-3 text-sm font-medium whitespace-nowrap transition-colors',
    active ? 'border-brand-600 text-brand-600' : 'border-transparent text-ink-muted hover:text-ink',
  )
}

export interface TabItem<V extends string = string> {
  value: V
  label: string
  /** Số đếm hiển thị cạnh nhãn, vd. "Pending 12". */
  count?: number
}

interface TabsProps<V extends string> {
  items: readonly TabItem<V>[]
  value: V
  onChange: (value: V) => void
  className?: string
}

/** Tab chuyển trạng thái trong cùng một trang (không đổi URL). */
export function Tabs<V extends string>({ items, value, onChange, className }: TabsProps<V>) {
  return (
    <div role="tablist" className={cn(LIST_CLASSES, className)}>
      {items.map((item) => (
        <button
          key={item.value}
          type="button"
          role="tab"
          aria-selected={item.value === value}
          onClick={() => onChange(item.value)}
          className={tabClasses(item.value === value)}
        >
          {item.label}
          {item.count !== undefined && ` ${item.count}`}
        </button>
      ))}
    </div>
  )
}

interface TabLinksProps {
  items: readonly { to: string; label: string }[]
  className?: string
}

/** Tab dạng link – mỗi tab là một route riêng (vd. Books / Categories / Authors). */
export function TabLinks({ items, className }: TabLinksProps) {
  return (
    <nav className={cn(LIST_CLASSES, className)}>
      {items.map((item) => (
        <NavLink key={item.to} to={item.to} end className={({ isActive }) => tabClasses(isActive)}>
          {item.label}
        </NavLink>
      ))}
    </nav>
  )
}
