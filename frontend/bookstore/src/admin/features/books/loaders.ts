import type { LoaderFunctionArgs } from 'react-router'
import { orNotFound } from '@/admin/lib/loader-utils'
import { booksApi } from './api'

export async function booksListLoader() {
  return { books: await booksApi.list() }
}

export async function bookCreateLoader() {
  return { options: await booksApi.getFormOptions() }
}

export async function bookEditLoader({ params }: LoaderFunctionArgs) {
  const [book, options] = await Promise.all([orNotFound(booksApi.get(params.id ?? '')), booksApi.getFormOptions()])
  return { book, options }
}
