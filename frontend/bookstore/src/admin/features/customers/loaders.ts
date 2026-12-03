import type { LoaderFunctionArgs } from 'react-router'
import { pageRedirect, readListState } from '@/admin/components/list/server-list'
import { ordersApi } from '@/admin/features/orders/api'
import { orNotFound } from '@/admin/lib/loader-utils'
import { customersApi } from './api'
import { CUSTOMER_LIST, CUSTOMER_ORDER_LIST } from './list'

export async function customersListLoader({ request }: LoaderFunctionArgs) {
  const state = readListState(request, CUSTOMER_LIST)
  const [page, counts] = await Promise.all([customersApi.page(state), customersApi.counts()])
  const back = pageRedirect(request, page.meta)
  if (back) throw back
  return { rows: page.data, meta: page.meta, state, counts }
}

export async function customerDetailLoader({ params, request }: LoaderFunctionArgs) {
  const id = params.id ?? ''
  const state = readListState(request, CUSTOMER_ORDER_LIST)
  const [customer, orders] = await orNotFound(
    Promise.all([customersApi.get(id), ordersApi.pageOfCustomer(id, state.page, state.pageSize)]),
  )
  const back = pageRedirect(request, orders.meta)
  if (back) throw back
  return { customer, orders: orders.data, meta: orders.meta, state }
}
