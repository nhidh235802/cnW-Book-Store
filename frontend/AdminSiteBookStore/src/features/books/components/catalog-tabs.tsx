import { paths } from '@/app/paths'
import { TabLinks } from '@/components/ui/tabs'

const CATALOG_TABS = [
  { to: paths.books, label: 'Books' },
  { to: paths.categories, label: 'Categories' },
  { to: paths.authors, label: 'Authors' },
]

/** Tab chuyển giữa 3 trang danh mục: Books / Categories / Authors. */
export function CatalogTabs() {
  return <TabLinks items={CATALOG_TABS} />
}
