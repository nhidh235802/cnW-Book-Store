import type { LoaderFunctionArgs } from 'react-router'
import { pageRedirect, readListState } from '@/admin/components/list/server-list'
import { booksApi } from '@/admin/features/books/api'
import { inventoryApi } from './api'
import { INVENTORY_LIST } from './list'

export async function inventoryLoader({ request }: LoaderFunctionArgs) {
  const state = readListState(request, INVENTORY_LIST)
  const [page, stats, options] = await Promise.all([
    inventoryApi.page(state),
    inventoryApi.stats(),
    booksApi.getFormOptions(),
  ])
  const back = pageRedirect(request, page.meta)
  if (back) throw back
  return { rows: page.data, meta: page.meta, state, stats, categories: options.categories }
}
