import { useState } from 'react'
import { Link, useLoaderData } from 'react-router'
import { ArrowRight } from 'lucide-react'
import { paths } from '@/admin/app/paths'
import { StatusBadge } from '@/admin/components/ui/badge'
import { Button } from '@/admin/components/ui/button'
import { Card, CardBody, CardHeader } from '@/admin/components/ui/card'
import { ConfirmDialog } from '@/admin/components/ui/confirm-dialog'
import { DataTable, type Column } from '@/admin/components/ui/data-table'
import { DetailItem } from '@/admin/components/ui/detail-item'
import { EvidencePhotos } from '@/admin/components/ui/evidence-photos'
import { Field, FormError, Textarea } from '@/admin/components/ui/form'
import { PageHeader } from '@/admin/components/ui/page-header'
import { useAction } from '@/admin/hooks/use-action'
import { formatCurrency, formatDateTime } from '@/admin/lib/format'
import { returnsApi } from '../api'
import { RETURN_STATUS } from '../constants'
import type { returnDetailLoader } from '../loaders'
import type { ReturnDetail, ReturnItem } from '../types'

const ITEM_COLUMNS: Column<ReturnItem>[] = [
  { key: 'book', header: 'Book', className: 'max-md:min-w-44', render: (item) => <span className="font-medium">{item.title}</span> },
  { key: 'unit', header: 'Unit price', render: (item) => formatCurrency(item.unitPrice) },
  { key: 'qty', header: 'Quantity', render: (item) => item.quantity },
  { key: 'line', header: 'Line total', render: (item) => formatCurrency(item.lineTotal) },
]

export function ReturnDetailPage() {
  const { request } = useLoaderData<typeof returnDetailLoader>()
  const refund = request.refundAmount ?? request.subtotal - request.discount

  return (
    <>
      <PageHeader
        title={`Return for ${request.orderCode}`}
        description={`Requested ${formatDateTime(request.createdAt)}`}
        actions={<StatusBadge status={request.status} config={RETURN_STATUS} />}
      />

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="space-y-5">
          <Card>
            <CardHeader title="Reason" />
            <CardBody className="space-y-4">
              <p className="text-sm leading-6 whitespace-pre-line text-ink-soft">{request.reason}</p>
              <EvidencePhotos urls={request.imageUrls} missing={request.missingImages} />
              <p className="text-xs text-ink-muted">
                {request.sealConfirmed
                  ? 'The customer confirmed the seal has not been opened.'
                  : 'The customer did not confirm the seal.'}
              </p>
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="Returned items" aside="The whole order is returned" className="flex-wrap" />
            <DataTable columns={ITEM_COLUMNS} rows={request.items} getRowKey={(item) => item.bookId} />
          </Card>

          {request.status === 'requested' && <Decision request={request} refund={refund} />}
        </div>

        <div className="space-y-5">
          <Card>
            <CardHeader title="Refund" />
            <CardBody>
              <dl className="space-y-4">
                <DetailItem label={request.refundAmount === null ? 'Would refund' : 'Refund amount'}>
                  <span className="text-xl font-semibold">{formatCurrency(refund)}</span>
                </DetailItem>
                <DetailItem label="Order total">
                  {formatCurrency(request.orderTotal)} · shipping is not refunded
                </DetailItem>
                {request.bank && (
                  <DetailItem label="Refunded to">
                    {request.bank.name} · {request.bank.number}
                    <br />
                    {request.bank.holder}
                  </DetailItem>
                )}
                {request.refundedAt && (
                  <DetailItem label="Refunded at">{formatDateTime(request.refundedAt)} (simulated)</DetailItem>
                )}
                {request.status === 'approved' && (
                  <p className="text-xs text-ink-muted">Waiting for the customer to send their bank details.</p>
                )}
              </dl>
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="Customer" />
            <CardBody className="space-y-2.5 text-[13px]">
              <p className="text-sm font-semibold">{request.customerName}</p>
              <p>{request.customerEmail}</p>
              <p>
                <Link
                  to={paths.order(request.orderId)}
                  className="inline-flex items-center gap-1 text-xs font-medium text-brand-600 hover:underline"
                >
                  View order <ArrowRight className="size-3" />
                </Link>
              </p>
            </CardBody>
          </Card>

          {request.reviewedAt && (
            <Card>
              <CardHeader title="Decision" />
              <CardBody>
                <dl className="space-y-4">
                  <DetailItem label="Decided at">{formatDateTime(request.reviewedAt)}</DetailItem>
                  <DetailItem label="Note to the customer">
                    <span className="whitespace-pre-line">{request.adminNote || '—'}</span>
                  </DetailItem>
                </dl>
              </CardBody>
            </Card>
          )}
        </div>
      </div>
    </>
  )
}

function Decision({ request, refund }: { request: ReturnDetail; refund: number }) {
  // Người khác có thể vừa xử lý (409): tải lại để thấy trạng thái mới.
  const decide = useAction(returnsApi.decide, { refreshOnError: true })
  const [note, setNote] = useState('')
  const [noteError, setNoteError] = useState<string>()
  const [confirming, setConfirming] = useState(false)

  async function reject() {
    if (!note.trim()) {
      setNoteError('Enter a reason to reject this request.')
      return
    }
    setNoteError(undefined)
    await decide.run(request.id, 'reject', note)
  }

  async function approve() {
    if (await decide.run(request.id, 'approve', note)) setConfirming(false)
  }

  return (
    <Card>
      <CardHeader title="Your decision" />
      <CardBody className="space-y-4">
        <Field label="Note to the customer" error={noteError} hint="Required to reject. Emailed to the customer.">
          <Textarea
            rows={3}
            maxLength={1000}
            value={note}
            onChange={(event) => {
              setNote(event.target.value)
              setNoteError(undefined)
            }}
          />
        </Field>
        <FormError message={confirming ? null : decide.error} />
        <div className="flex justify-end gap-3">
          <Button variant="secondary" className="min-w-28" disabled={decide.pending} onClick={reject}>
            Reject
          </Button>
          <Button
            className="min-w-36"
            disabled={decide.pending}
            onClick={() => {
              decide.resetError()
              setNoteError(undefined)
              setConfirming(true)
            }}
          >
            Approve
          </Button>
        </div>
      </CardBody>

      <ConfirmDialog
        open={confirming}
        title="Approve return"
        message={`The order becomes Returned, its books go back into stock and ${formatCurrency(refund)} is owed to the customer. This cannot be undone.`}
        confirmLabel="Approve"
        pendingLabel="Approving…"
        pending={decide.pending}
        error={decide.error}
        onConfirm={approve}
        onClose={() => setConfirming(false)}
      />
    </Card>
  )
}
