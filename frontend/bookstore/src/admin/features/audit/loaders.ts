import type { LoaderFunctionArgs } from 'react-router'
import { pageRedirect, readListState } from '@/admin/components/list/server-list'
import { auditApi } from './api'
import { AUDIT_LIST } from './list'

export async function auditLoader({ request }: LoaderFunctionArgs) {
  const state = readListState(request, AUDIT_LIST)
  const page = await auditApi.page(state)
  const back = pageRedirect(request, page.meta)
  if (back) throw back
  return { rows: page.data, meta: page.meta, state }
}
