import { authorsApi } from './api'

export async function authorsLoader() {
  return { authors: await authorsApi.list() }
}
