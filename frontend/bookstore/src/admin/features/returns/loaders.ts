import type { LoaderFunctionArgs } from 'react-router'
import { pageRedirect, readListState } from '@/admin/components/list/server-list'
import { orNotFound } from '@/admin/lib/loader-utils'
import { returnsApi } from './api'
import { RETURN_LIST } from './list'

export async function returnsListLoader({ request }: LoaderFunctionArgs) {
  const state = readListState(request, RETURN_LIST)
  const [page, counts] = await Promise.all([returnsApi.page(state), returnsApi.counts()])
  const back = pageRedirect(request, page.meta)
  if (back) throw back
  return { rows: page.data, meta: page.meta, state, counts }
}

export async function returnDetailLoader({ params }: LoaderFunctionArgs) {
  return { request: await orNotFound(returnsApi.get(params.id ?? '')) }
}
