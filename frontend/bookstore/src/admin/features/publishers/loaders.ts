import type { LoaderFunctionArgs } from 'react-router'
import { pageRedirect, readListState } from '@/admin/components/list/server-list'
import { publishersApi } from './api'
import { PUBLISHER_LIST } from './list'

export async function publishersLoader({ request }: LoaderFunctionArgs) {
  const state = readListState(request, PUBLISHER_LIST)
  const page = await publishersApi.page(state)
  const back = pageRedirect(request, page.meta)
  if (back) throw back
  return { rows: page.data, meta: page.meta, state }
}
