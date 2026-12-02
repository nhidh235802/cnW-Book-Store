import type { LoaderFunctionArgs } from 'react-router'
import { pageRedirect, readListState } from '@/admin/components/list/server-list'
import { orNotFound } from '@/admin/lib/loader-utils'
import { ordersApi } from './api'
import { ORDER_LIST } from './list'

export async function ordersListLoader({ request }: LoaderFunctionArgs) {
  const state = readListState(request, ORDER_LIST)
  const [page, counts] = await Promise.all([ordersApi.page(state), ordersApi.statusCounts()])
  const back = pageRedirect(request, page.meta)
  if (back) throw back
  return { rows: page.data, meta: page.meta, state, counts }
}

export async function orderDetailLoader({ params }: LoaderFunctionArgs) {
  return { order: await orNotFound(ordersApi.get(params.id ?? '')) }
}
