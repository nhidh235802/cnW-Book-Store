import type { LoaderFunctionArgs } from 'react-router'
import { pageRedirect, readListState } from '@/admin/components/list/server-list'
import { orNotFound } from '@/admin/lib/loader-utils'
import { messagesApi } from './api'
import { MESSAGE_LIST } from './list'

export async function messagesLoader({ request }: LoaderFunctionArgs) {
  const state = readListState(request, MESSAGE_LIST)
  const [page, counts] = await Promise.all([messagesApi.page(state), messagesApi.counts()])
  const back = pageRedirect(request, page.meta)
  if (back) throw back
  return { rows: page.data, meta: page.meta, state, counts }
}

export async function messageDetailLoader({ params }: LoaderFunctionArgs) {
  return { message: await orNotFound(messagesApi.get(params.id ?? '')) }
}
