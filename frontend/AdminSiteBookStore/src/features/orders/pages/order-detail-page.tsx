import { useState } from 'react'
import { Link, useLoaderData } from 'react-router'
import { ArrowRight } from 'lucide-react'
import { paths } from '@/app/paths'
import { Button } from '@/components/ui/button'
import { Card, CardBody, CardHeader } from '@/components/ui/card'
import { DataTable, CellTitle, type Column } from '@/components/ui/data-table'
import { DetailItem } from '@/components/ui/detail-item'
import { PageHeader } from '@/components/ui/page-header'
import { formatCurrency, formatLongDate } from '@/lib/format'
import { FulfillmentDialog } from '../components/fulfillment-dialog'
import { FULFILLMENT_STATUS, PAYMENT_STATUS, orderItemCount, orderTotal } from '../constants'
import type { orderDetailLoader } from '../loaders'
import type { OrderItem } from '../types'

const ITEM_COLUMNS: Column<OrderItem>[] = [
  {
    key: 'book',
    header: 'Book',
    render: (item) => <CellTitle title={item.title} subtitle={`${item.author} · ${item.bookId}`} />,
  },
  { key: 'unit', header: 'Unit price', render: (item) => formatCurrency(item.unitPrice) },
  { key: 'qty', header: 'Quantity', render: (item) => item.quantity },
  { key: 'line', header: 'Line total', render: (item) => formatCurrency(item.unitPrice * item.quantity) },
]

export function OrderDetailPage() {
  const { order } = useLoaderData<typeof orderDetailLoader>()
  const [fulfillmentOpen, setFulfillmentOpen] = useState(false)
  const address = order.shippingAddress

  return (
    <>
      <PageHeader
        title={`Order ${order.id}`}
        description={[
          formatLongDate(order.placedAt),
          FULFILLMENT_STATUS[order.status].label.toLowerCase(),
          PAYMENT_STATUS[order.paymentStatus].label.toLowerCase(),
        ].join(' · ')}
        actions={<Button onClick={() => setFulfillmentOpen(true)}>Update status</Button>}
      />

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="space-y-5">
          <Card>
            <CardHeader title="Order items" aside={`${order.items.length} unique titles`} />
            <DataTable columns={ITEM_COLUMNS} rows={order.items} getRowKey={(item) => item.bookId} />
          </Card>

          <Card>
            <CardHeader title="Order summary" />
            <CardBody>
              <dl className="space-y-4">
                <div className="flex justify-between text-ink-soft">
                  <dt>Total items</dt>
                  <dd>{orderItemCount(order)}</dd>
                </div>
                <div className="flex items-baseline justify-between">
                  <dt className="font-semibold">Order total</dt>
                  <dd className="text-2xl font-semibold">{formatCurrency(orderTotal(order))}</dd>
                </div>
              </dl>
            </CardBody>
          </Card>
        </div>

        <div className="space-y-5">
          <Card>
            <CardHeader title="Customer" />
            <CardBody className="space-y-2.5 text-[13px]">
              <p className="text-sm font-semibold">{order.customerName}</p>
              <p>{order.customerEmail}</p>
              {order.customerPhone && <p>{order.customerPhone}</p>}
              <Link
                to={paths.customer(order.customerId)}
                className="inline-flex items-center gap-1 text-xs font-medium text-brand-600 hover:underline"
              >
                View customer <ArrowRight className="size-3" />
              </Link>
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="Shipping address" />
            <CardBody>
              <address className="text-[13px] leading-6 not-italic">
                {address.name}
                <br />
                {address.phone}
                <br />
                {address.street}
                <br />
                {address.city}, {address.postalCode}
                <br />
                {address.country}
              </address>
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="Payment" />
            <CardBody>
              <dl className="space-y-4">
                <DetailItem label="Payment method">
                  {order.paymentMethod} · {PAYMENT_STATUS[order.paymentStatus].label.toLowerCase()}
                </DetailItem>
                <DetailItem label="Transaction ID">{order.transactionId}</DetailItem>
              </dl>
            </CardBody>
          </Card>

          {order.internalNote && (
            <Card>
              <CardHeader title="Internal note" />
              <CardBody className="text-[13px] whitespace-pre-line text-ink-soft">{order.internalNote}</CardBody>
            </Card>
          )}
        </div>
      </div>

      <FulfillmentDialog open={fulfillmentOpen} order={order} onClose={() => setFulfillmentOpen(false)} />
    </>
  )
}
