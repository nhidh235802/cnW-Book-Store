import type { LoaderFunctionArgs } from 'react-router'
import { dashboardApi } from './api'
import { readPeriod } from './periods'

export async function dashboardLoader({ request }: LoaderFunctionArgs) {
  return dashboardApi.getOverview(readPeriod(request))
}
