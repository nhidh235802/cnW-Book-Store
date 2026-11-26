import { dashboardApi } from './api'

export async function dashboardLoader() {
  return dashboardApi.getOverview()
}
