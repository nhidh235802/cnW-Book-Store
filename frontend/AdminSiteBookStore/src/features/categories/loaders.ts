import { categoriesApi } from './api'

export async function categoriesLoader() {
  return { categories: await categoriesApi.list() }
}
