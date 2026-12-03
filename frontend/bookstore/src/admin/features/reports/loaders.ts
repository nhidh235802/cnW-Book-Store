import type { LoaderFunctionArgs } from 'react-router'
import { reportsApi } from './api'
import { readReportRange } from './range'

export async function reportsLoader({ request }: LoaderFunctionArgs) {
  return reportsApi.getReport(readReportRange(request))
}
