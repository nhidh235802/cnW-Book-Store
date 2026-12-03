import { pagingQuery, type ListState } from '@/admin/components/list/server-list'
import { addDays, today } from '@/admin/lib/format'
import { http } from '@/admin/lib/http'
import { AUDIT_DATE_DAYS } from './list'
import type { AuditEntry } from './types'

export const auditApi = {
  /** Một trang nhật ký: backend tìm, lọc loại đối tượng và ngày, sắp xếp, phân trang. */
  page(state: ListState) {
    const days = AUDIT_DATE_DAYS[state.filters.date]
    return http.getPage<AuditEntry>('/admin/audit-logs', {
      ...pagingQuery(state),
      sort: state.sort,
      entityType: state.filters.entity || undefined,
      from: days ? addDays(today(), 1 - days) : undefined,
    })
  },
}
