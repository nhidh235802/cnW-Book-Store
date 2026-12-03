import { useState } from 'react'
import { Link, useLoaderData } from 'react-router'
import { ArrowRight } from 'lucide-react'
import { paths } from '@/admin/app/paths'
import { StatusBadge } from '@/admin/components/ui/badge'
import { Button } from '@/admin/components/ui/button'
import { Card, CardBody, CardHeader } from '@/admin/components/ui/card'
import { ConfirmDialog } from '@/admin/components/ui/confirm-dialog'
import { DetailItem } from '@/admin/components/ui/detail-item'
import { EvidencePhotos } from '@/admin/components/ui/evidence-photos'
import { Field, FormError, Textarea } from '@/admin/components/ui/form'
import { PageHeader } from '@/admin/components/ui/page-header'
import { FULFILLMENT_STATUS } from '@/admin/features/orders/constants'
import { useAction } from '@/admin/hooks/use-action'
import { formatDateTime } from '@/admin/lib/format'
import { complaintsApi } from '../api'
import { COMPLAINT_STATUS, COMPLAINT_TYPE_LABELS } from '../constants'
import type { complaintDetailLoader } from '../loaders'
import type { ComplaintDetail } from '../types'

const CLOSING = {
  resolved: {
    title: 'Resolve complaint',
    confirmLabel: 'Resolve',
    pendingLabel: 'Resolving…',
  },
  rejected: {
    title: 'Reject complaint',
    confirmLabel: 'Reject',
    pendingLabel: 'Rejecting…',
  },
} as const

export function ComplaintDetailPage() {
  const { complaint } = useLoaderData<typeof complaintDetailLoader>()
  const open = complaint.status === 'new' || complaint.status === 'in_progress'

  return (
    <>
      <PageHeader
        title={`Complaint ${complaint.code}`}
        description={`Sent ${formatDateTime(complaint.createdAt)}`}
        actions={<StatusBadge status={complaint.status} config={COMPLAINT_STATUS} />}
      />

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="space-y-5">
          <Card>
            <CardHeader title={complaint.subject} aside={COMPLAINT_TYPE_LABELS[complaint.type]} />
            <CardBody className="space-y-4">
              <p className="text-sm leading-6 break-words whitespace-pre-line text-ink-soft">{complaint.content}</p>
              <EvidencePhotos urls={complaint.imageUrls} missing={complaint.missingImages} />
            </CardBody>
          </Card>

          {open ? (
            <ReplyForm key={complaint.id} complaint={complaint} />
          ) : (
            <Card>
              <CardHeader title="Reply to the customer" />
              <CardBody>
                <dl className="space-y-4">
                  <DetailItem label="Reply">
                    <span className="break-words whitespace-pre-line">{complaint.reply || '—'}</span>
                  </DetailItem>
                  {complaint.resolvedAt && (
                    <DetailItem label="Closed at">{formatDateTime(complaint.resolvedAt)}</DetailItem>
                  )}
                </dl>
              </CardBody>
            </Card>
          )}
        </div>

        <div className="space-y-5">
          <Card>
            <CardHeader title="Customer" />
            <CardBody className="space-y-2.5 text-[13px]">
              <p className="text-sm font-semibold">{complaint.customerName}</p>
              <p>{complaint.customerEmail}</p>
              <p>
                <Link
                  to={paths.customer(complaint.customerId)}
                  className="inline-flex items-center gap-1 text-xs font-medium text-brand-600 hover:underline"
                >
                  View customer <ArrowRight className="size-3" />
                </Link>
              </p>
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="Related order" />
            <CardBody className="space-y-2.5 text-[13px]">
              {complaint.order ? (
                <>
                  <p className="text-sm font-semibold">{complaint.order.code}</p>
                  <StatusBadge status={complaint.order.status} config={FULFILLMENT_STATUS} />
                  <p>
                    <Link
                      to={paths.order(complaint.order.id)}
                      className="inline-flex items-center gap-1 text-xs font-medium text-brand-600 hover:underline"
                    >
                      View order <ArrowRight className="size-3" />
                    </Link>
                  </p>
                </>
              ) : (
                <p className="text-ink-muted">Not about a particular order.</p>
              )}
            </CardBody>
          </Card>
        </div>
      </div>
    </>
  )
}

/** Một phản hồi duy nhất: gửi khi đóng khiếu nại. "Start working" chỉ đổi trạng thái. */
function ReplyForm({ complaint }: { complaint: ComplaintDetail }) {
  // Người khác có thể vừa xử lý: tải lại để thấy trạng thái mới.
  const update = useAction(complaintsApi.setStatus, { refreshOnError: true })
  const [reply, setReply] = useState('')
  const [replyError, setReplyError] = useState<string>()
  const [closing, setClosing] = useState<keyof typeof CLOSING | null>(null)

  function ask(status: keyof typeof CLOSING) {
    if (!reply.trim()) {
      setReplyError('Write a reply to close this complaint.')
      return
    }
    setReplyError(undefined)
    update.resetError()
    setClosing(status)
  }

  async function close() {
    if (closing && (await update.run(complaint.id, closing, reply))) setClosing(null)
  }

  const dialog = CLOSING[closing ?? 'resolved']

  return (
    <Card>
      <CardHeader title="Reply to the customer" />
      <CardBody className="space-y-4">
        <Field label="Reply" error={replyError} hint="Required to resolve or reject. Emailed to the customer.">
          <Textarea
            rows={4}
            maxLength={2000}
            value={reply}
            onChange={(event) => {
              setReply(event.target.value)
              setReplyError(undefined)
            }}
          />
        </Field>
        <FormError message={closing ? null : update.error} />
        <div className="flex flex-wrap justify-end gap-3">
          {complaint.status === 'new' && (
            <Button
              variant="secondary"
              className="mr-auto"
              disabled={update.pending}
              onClick={() => update.run(complaint.id, 'in_progress')}
            >
              Mark in progress
            </Button>
          )}
          <Button variant="secondary" className="min-w-28" disabled={update.pending} onClick={() => ask('rejected')}>
            Reject
          </Button>
          <Button className="min-w-36" disabled={update.pending} onClick={() => ask('resolved')}>
            Resolve
          </Button>
        </div>
      </CardBody>

      <ConfirmDialog
        open={closing !== null}
        title={dialog.title}
        message={`The reply is emailed to ${complaint.customerEmail} and the complaint is closed. This cannot be undone.`}
        confirmLabel={dialog.confirmLabel}
        pendingLabel={dialog.pendingLabel}
        pending={update.pending}
        error={update.error}
        onConfirm={close}
        onClose={() => setClosing(null)}
      />
    </Card>
  )
}
