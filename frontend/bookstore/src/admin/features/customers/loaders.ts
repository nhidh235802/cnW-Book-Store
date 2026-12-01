import type { LoaderFunctionArgs } from 'react-router'
import { orNotFound } from '@/admin/lib/loader-utils'
import { customersApi } from './api'

export async function customersListLoader() {
  return { customers: await customersApi.list() }
}

export async function customerDetailLoader({ params }: LoaderFunctionArgs) {
  return { customer: await orNotFound(customersApi.get(params.id ?? '')) }
}
