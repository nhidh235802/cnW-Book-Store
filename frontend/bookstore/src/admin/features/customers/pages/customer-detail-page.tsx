import { useState } from 'react'
import { useLoaderData, useNavigation } from 'react-router'
import { useListControls } from '@/admin/components/list/server-list'
import { Avatar } from '@/admin/components/ui/avatar'
import { StatusBadge } from '@/admin/components/ui/badge'
import { Button } from '@/admin/components/ui/button'
import { Card, CardBody, CardHeader } from '@/admin/components/ui/card'
import { DataTable } from '@/admin/components/ui/data-table'
import { PageHeader } from '@/admin/components/ui/page-header'
import { Pagination } from '@/admin/components/ui/pagination'
import { StatCard, StatGrid } from '@/admin/components/ui/stat-card'
import { pickOrderColumns } from '@/admin/features/orders/components/order-columns'
import { cn } from '@/admin/lib/cn'
import { formatCurrency, formatDate } from '@/admin/lib/format'
import { CustomerEditDialog } from '../components/customer-edit-dialog'
import { CustomerStatusDialog } from '../components/customer-status-dialog'
import { CUSTOMER_STATUS } from '../constants'
import { CUSTOMER_ORDER_LIST } from '../list'
import type { customerDetailLoader } from '../loaders'

const ORDER_COLUMNS = pickOrderColumns(['id', 'date', 'items', 'total', 'payment', 'status', 'actions'])

/** Trang chi tiết khách hàng: hồ sơ (sửa, khóa/mở khóa), số liệu và lịch sử đơn. */
export function CustomerDetailPage() {
  const { customer, orders, meta, state } = useLoaderData<typeof customerDetailLoader>()
  // Trang lịch sử đơn nằm trên URL, backend phân trang.
  const controls = useListControls(CUSTOMER_ORDER_LIST)
  const loading = useNavigation().state === 'loading'
  // Tổng chi tiêu chỉ tính đơn hoàn tất → chia cho số đơn hoàn tất.
  const averageOrder = customer.completedCount ? customer.totalSpent / customer.completedCount : 0
  const contact = [customer.email, customer.phone].filter(Boolean).join(' · ')
  const [dialog, setDialog] = useState<'edit' | 'status' | null>(null)
  const close = () => setDialog(null)

  return (
    <>
      <PageHeader
        title="Customer detail"
        actions={
          <>
            <Button variant="secondary" onClick={() => setDialog('edit')}>
              Edit customer
            </Button>
            <Button variant={customer.status === 'locked' ? 'primary' : 'danger'} onClick={() => setDialog('status')}>
              {customer.status === 'locked' ? 'Unlock account' : 'Lock account'}
            </Button>
          </>
        }
      />

      <Card className="mb-6">
        <CardBody className="flex items-start gap-4 pt-5">
          <Avatar name={customer.name} src={customer.avatarUrl} className="size-14 text-base" />
          <div className="min-w-0 space-y-2 text-[13px]">
            <div className="flex flex-wrap items-center gap-3">
              <h2 className="text-lg font-semibold text-ink">{customer.name}</h2>
              <StatusBadge status={customer.status} config={CUSTOMER_STATUS} />
            </div>
            <p className="break-words">{contact}</p>
            <p className="text-xs text-ink-muted">Registered {formatDate(customer.registeredAt)}</p>
          </div>
        </CardBody>
      </Card>

      <StatGrid>
        <StatCard label="Total orders" value={customer.orderCount} />
        <StatCard label="Total spent" value={formatCurrency(customer.totalSpent)} />
        <StatCard label="Average order value" value={formatCurrency(averageOrder)} />
        <StatCard
          label="Last order date"
          valueSize="md"
          value={customer.lastOrderAt ? formatDate(customer.lastOrderAt) : '—'}
        />
      </StatGrid>

      <Card>
        <CardHeader title="Order history" aside={`${orders.length} of ${meta.total} recorded`} />
        <div className={cn('transition-opacity', loading && 'opacity-60')}>
          <DataTable
            columns={ORDER_COLUMNS}
            rows={orders}
            getRowKey={(order) => order.id}
            emptyMessage="This customer has not placed any orders yet."
          />
        </div>
        <Pagination
          page={state.page}
          pageSize={state.pageSize}
          total={meta.total}
          noun="orders"
          onPageChange={controls.setPage}
          onPageSizeChange={controls.setPageSize}
        />
      </Card>

      <CustomerEditDialog open={dialog === 'edit'} customer={customer} onClose={close} />
      <CustomerStatusDialog open={dialog === 'status'} customer={customer} onClose={close} />
    </>
  )
}
