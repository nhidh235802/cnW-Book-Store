import type { LoaderFunctionArgs } from 'react-router'
import { pageRedirect, readListState } from '@/admin/components/list/server-list'
import { orNotFound } from '@/admin/lib/loader-utils'
import { blogApi } from './api'
import { POST_LIST } from './list'

export async function postsLoader({ request }: LoaderFunctionArgs) {
  const state = readListState(request, POST_LIST)
  const [page, counts] = await Promise.all([blogApi.page(state), blogApi.counts()])
  const back = pageRedirect(request, page.meta)
  if (back) throw back
  return { rows: page.data, meta: page.meta, state, counts }
}

export async function postEditLoader({ params }: LoaderFunctionArgs) {
  return { post: await orNotFound(blogApi.get(params.id ?? '')) }
}
