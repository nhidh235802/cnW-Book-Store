import {
  Archive,
  BookOpen,
  ChartLine,
  LayoutDashboard,
  Mail,
  MessageCircleWarning,
  MessageSquareText,
  Newspaper,
  ScrollText,
  Settings,
  ShoppingBag,
  Tag,
  Undo2,
  Users,
  type LucideIcon,
} from 'lucide-react'
import { paths } from '@/admin/app/paths'

export interface NavItem {
  to: string
  label: string
  icon: LucideIcon
  /** true = chỉ active khi URL khớp chính xác (dùng cho "/"). */
  end?: boolean
}

/** Menu sidebar, chia nhóm giống Figma (mỗi nhóm cách nhau một khoảng). */
export const NAV_GROUPS: NavItem[][] = [
  [
    { to: paths.dashboard, label: 'Dashboard', icon: LayoutDashboard, end: true },
    { to: paths.books, label: 'Books', icon: BookOpen },
  ],
  [
    { to: paths.orders, label: 'Orders', icon: ShoppingBag },
    { to: paths.returns, label: 'Returns', icon: Undo2 },
    { to: paths.complaints, label: 'Complaints', icon: MessageCircleWarning },
    { to: paths.messages, label: 'Messages', icon: Mail },
    { to: paths.customers, label: 'Customers', icon: Users },
    { to: paths.reviews, label: 'Reviews', icon: MessageSquareText },
    { to: paths.inventory, label: 'Inventory', icon: Archive },
    { to: paths.promotions, label: 'Promotions', icon: Tag },
    { to: paths.blog, label: 'Blog', icon: Newspaper },
  ],
  [
    { to: paths.reports, label: 'Reports', icon: ChartLine },
    { to: paths.auditLogs, label: 'Audit log', icon: ScrollText },
    { to: paths.settings, label: 'Settings', icon: Settings },
  ],
]
