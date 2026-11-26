import { useState } from 'react'
import { useLoaderData } from 'react-router'
import { Card, CardBody, CardHeader } from '@/components/ui/card'
import { DataTable } from '@/components/ui/data-table'
import { PageHeader } from '@/components/ui/page-header'
import { Pagination } from '@/components/ui/pagination'
import { StatCard, StatGrid } from '@/components/ui/stat-card'
import { pickOrderColumns } from '@/features/orders/components/order-columns'
import { formatCurrency, formatDate } from '@/lib/format'
import { ACTIVE_STATUS } from '@/lib/status'
import type { customerDetailLoader } from '../loaders'

const ORDER_COLUMNS = pickOrderColumns(['id', 'date', 'items', 'total', 'payment', 'status', 'actions'])

/** Trang chi tiết khách hàng – chỉ đọc (Figma: "List → Read-only detail"). */
export function CustomerDetailPage() {
  const { customer } = useLoaderData<typeof customerDetailLoader>()
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(5)

  const orders = customer.orders.slice((page - 1) * pageSize, page * pageSize)
  // Tổng chi tiêu đã bỏ đơn hủy → chia cho số đơn không bị hủy.
  const countedOrders = customer.orders.filter((order) => order.status !== 'cancelled').length
  const averageOrder = countedOrders ? customer.totalSpent / countedOrders : 0
  const contact = [customer.email, customer.phone].filter(Boolean).join(' · ')

  return (
    <>
      <PageHeader title="Customer detail" />

      <Card className="mb-6">
        <CardHeader title={customer.name} className="pb-2" />
        <CardBody className="space-y-2 text-[13px]">
          <p className="font-medium text-brand-600">
            {customer.id} · {ACTIVE_STATUS[customer.status].label}
          </p>
          <p>{contact}</p>
          <p className="text-xs text-ink-muted">Registered {formatDate(customer.registeredAt)}</p>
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
        <CardHeader title="Order history" aside={`${orders.length} of ${customer.orderCount} recorded`} />
        <DataTable
          columns={ORDER_COLUMNS}
          rows={orders}
          getRowKey={(order) => order.id}
          emptyMessage="This customer has not placed any orders yet."
        />
        <Pagination
          page={page}
          pageSize={pageSize}
          total={customer.orders.length}
          noun="orders"
          onPageChange={setPage}
          onPageSizeChange={(size) => {
            setPageSize(size)
            setPage(1)
          }}
        />
      </Card>
    </>
  )
}
