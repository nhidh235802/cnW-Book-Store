import type { LoaderFunctionArgs } from 'react-router'
import { orNotFound } from '@/admin/lib/loader-utils'
import { ordersApi } from './api'

export async function ordersListLoader() {
  return { orders: await ordersApi.list() }
}

export async function orderDetailLoader({ params }: LoaderFunctionArgs) {
  return { order: await orNotFound(ordersApi.get(params.id ?? '')) }
}
