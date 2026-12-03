import type { LoaderFunctionArgs } from 'react-router'
import { pageRedirect, readListState } from '@/admin/components/list/server-list'
import { reviewsApi } from './api'
import { REVIEW_LIST } from './list'

export async function reviewsLoader({ request }: LoaderFunctionArgs) {
  const state = readListState(request, REVIEW_LIST)
  const [page, counts] = await Promise.all([reviewsApi.page(state), reviewsApi.counts()])
  const back = pageRedirect(request, page.meta)
  if (back) throw back
  return { rows: page.data, meta: page.meta, state, counts }
}
