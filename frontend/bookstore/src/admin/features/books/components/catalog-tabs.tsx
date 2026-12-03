import { paths } from '@/admin/app/paths'
import { TabLinks } from '@/admin/components/ui/tabs'

const CATALOG_TABS = [
  { to: paths.books, label: 'Books' },
  { to: paths.categories, label: 'Categories' },
  { to: paths.authors, label: 'Authors' },
  { to: paths.publishers, label: 'Publishers' },
]

/** Tab chuyển giữa 4 trang: Books / Categories / Authors / Publishers. */
export function CatalogTabs() {
  return <TabLinks items={CATALOG_TABS} />
}
