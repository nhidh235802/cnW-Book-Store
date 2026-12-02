import type { LoaderFunctionArgs } from 'react-router'
import { pageRedirect, readListState } from '@/admin/components/list/server-list'
import { promotionsApi } from './api'
import { PROMOTION_LIST } from './list'

export async function promotionsLoader({ request }: LoaderFunctionArgs) {
  const state = readListState(request, PROMOTION_LIST)
  const [page, counts] = await Promise.all([promotionsApi.page(state), promotionsApi.counts()])
  const back = pageRedirect(request, page.meta)
  if (back) throw back
  return { rows: page.data, meta: page.meta, state, counts }
}
