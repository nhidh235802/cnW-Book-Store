import type { LoaderFunctionArgs } from 'react-router'
import { pageRedirect, readListState } from '@/admin/components/list/server-list'
import { booksApi } from '@/admin/features/books/api'
import { ApiError } from '@/admin/lib/http'
import { orNotFound } from '@/admin/lib/loader-utils'
import { inventoryApi } from './api'
import { IMPORT_LIST, INVENTORY_LIST, MOVEMENT_LIST } from './list'

export async function inventoryLoader({ request }: LoaderFunctionArgs) {
  const state = readListState(request, INVENTORY_LIST)
  const [page, stats, options] = await Promise.all([
    inventoryApi.page(state),
    inventoryApi.stats(),
    booksApi.getFormOptions(),
  ])
  const back = pageRedirect(request, page.meta)
  if (back) throw back
  return { rows: page.data, meta: page.meta, state, stats, categories: options.categories }
}

export async function importsLoader({ request }: LoaderFunctionArgs) {
  const state = readListState(request, IMPORT_LIST)
  const page = await inventoryApi.imports(state)
  const back = pageRedirect(request, page.meta)
  if (back) throw back
  return { rows: page.data, meta: page.meta, state }
}

export async function importDetailLoader({ params }: LoaderFunctionArgs) {
  return { stockImport: await orNotFound(inventoryApi.importDetail(params.id ?? '')) }
}

/** `?bookId=` (từ Adjust stock hoặc lịch sử kho): điền sẵn một dòng. */
export async function importCreateLoader({ request }: LoaderFunctionArgs) {
  const bookId = new URL(request.url).searchParams.get('bookId')
  if (!bookId) return { preset: null }
  try {
    const book = await inventoryApi.book(bookId)
    return { preset: book.deleted ? null : book }
  } catch (error) {
    // Link cũ hoặc id sai: mở form trống thay vì báo lỗi.
    if (error instanceof ApiError && (error.status === 404 || error.status === 422)) return { preset: null }
    throw error
  }
}

export async function movementsLoader({ params, request }: LoaderFunctionArgs) {
  const id = params.id ?? ''
  const state = readListState(request, MOVEMENT_LIST)
  const [book, movements] = await orNotFound(
    Promise.all([inventoryApi.book(id), inventoryApi.movements(id, state.page, state.pageSize)]),
  )
  const back = pageRedirect(request, movements.meta)
  if (back) throw back
  return { book, rows: movements.data, meta: movements.meta, state }
}
