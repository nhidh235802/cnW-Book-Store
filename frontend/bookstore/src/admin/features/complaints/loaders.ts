import type { LoaderFunctionArgs } from 'react-router'
import { pageRedirect, readListState } from '@/admin/components/list/server-list'
import { orNotFound } from '@/admin/lib/loader-utils'
import { complaintsApi } from './api'
import { COMPLAINT_LIST } from './list'

export async function complaintsListLoader({ request }: LoaderFunctionArgs) {
  const state = readListState(request, COMPLAINT_LIST)
  // Bộ lọc loại lạ trên URL sẽ làm backend trả 422 → coi như không lọc.
  if (!['', 'order', 'product', 'payment', 'service', 'other'].includes(state.filters.type)) state.filters.type = ''
  const [page, counts] = await Promise.all([complaintsApi.page(state), complaintsApi.counts()])
  const back = pageRedirect(request, page.meta)
  if (back) throw back
  return { rows: page.data, meta: page.meta, state, counts }
}

export async function complaintDetailLoader({ params }: LoaderFunctionArgs) {
  return { complaint: await orNotFound(complaintsApi.get(params.id ?? '')) }
}
