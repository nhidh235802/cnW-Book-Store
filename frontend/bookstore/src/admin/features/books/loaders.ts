import type { LoaderFunctionArgs } from 'react-router'
import { pageRedirect, readListState } from '@/admin/components/list/server-list'
import { settingsApi } from '@/admin/features/settings/api'
import { orNotFound } from '@/admin/lib/loader-utils'
import { booksApi } from './api'
import { BOOK_LIST } from './list'

export async function booksListLoader({ request }: LoaderFunctionArgs) {
  const state = readListState(request, BOOK_LIST)
  // Danh mục/tác giả cho hai ô lọc; ngưỡng "Low stock" là cài đặt chung của cửa hàng.
  const [store, options] = await Promise.all([settingsApi.getStore(), booksApi.getFormOptions()])
  const page = await booksApi.page(state, store.lowStockThreshold)
  const back = pageRedirect(request, page.meta)
  if (back) throw back
  return { rows: page.data, meta: page.meta, state, options }
}

export async function bookCreateLoader() {
  return { options: await booksApi.getFormOptions() }
}

export async function bookEditLoader({ params }: LoaderFunctionArgs) {
  const [book, options] = await Promise.all([orNotFound(booksApi.get(params.id ?? '')), booksApi.getFormOptions()])
  return { book, options }
}
