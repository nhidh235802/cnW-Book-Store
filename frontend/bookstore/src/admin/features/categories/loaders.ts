import type { LoaderFunctionArgs } from 'react-router'
import { pageRedirect, readListState } from '@/admin/components/list/server-list'
import { categoriesApi } from './api'
import { CATEGORY_LIST } from './list'

export async function categoriesLoader({ request }: LoaderFunctionArgs) {
  const state = readListState(request, CATEGORY_LIST)
  const [page, lookups] = await Promise.all([categoriesApi.page(state), categoriesApi.lookups()])
  const back = pageRedirect(request, page.meta)
  if (back) throw back
  return { rows: page.data, meta: page.meta, state, lookups }
}
