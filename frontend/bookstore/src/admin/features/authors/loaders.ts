import type { LoaderFunctionArgs } from 'react-router'
import { pageRedirect, readListState } from '@/admin/components/list/server-list'
import { authorsApi } from './api'
import { AUTHOR_LIST } from './list'

export async function authorsLoader({ request }: LoaderFunctionArgs) {
  const state = readListState(request, AUTHOR_LIST)
  const page = await authorsApi.page(state)
  const back = pageRedirect(request, page.meta)
  if (back) throw back
  return { rows: page.data, meta: page.meta, state }
}
