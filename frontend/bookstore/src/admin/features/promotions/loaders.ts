import { promotionsApi } from './api'

export async function promotionsLoader() {
  return { promotions: await promotionsApi.list() }
}
