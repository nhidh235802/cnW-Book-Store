import { reportsApi } from './api'

export async function reportsLoader() {
  return reportsApi.getReport()
}
