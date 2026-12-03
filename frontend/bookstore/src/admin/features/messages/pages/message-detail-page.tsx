import { useState } from 'react'
import { Link, useLoaderData } from 'react-router'
import { ArrowRight } from 'lucide-react'
import { paths } from '@/admin/app/paths'
import { StatusBadge } from '@/admin/components/ui/badge'
import { Button } from '@/admin/components/ui/button'
import { Card, CardBody, CardHeader } from '@/admin/components/ui/card'
import { Field, FormError, Textarea } from '@/admin/components/ui/form'
import { PageHeader } from '@/admin/components/ui/page-header'
import { useAction } from '@/admin/hooks/use-action'
import { formatDateTime } from '@/admin/lib/format'
import { messagesApi } from '../api'
import { MESSAGE_STATUS } from '../constants'
import type { messageDetailLoader } from '../loaders'
import type { ContactMessage, MessageStatus } from '../types'

export function MessageDetailPage() {
  const { message } = useLoaderData<typeof messageDetailLoader>()
  // key: đổi sang tin khác thì ô trả lời khởi tạo lại.
  return <Message key={message.id} message={message} />
}

function Message({ message }: { message: ContactMessage }) {
  // Người khác có thể vừa đóng hoặc trả lời: tải lại để thấy trạng thái mới.
  const status = useAction(messagesApi.setStatus, { refreshOnError: true })
  const send = useAction(messagesApi.reply, { refreshOnError: true })
  const [reply, setReply] = useState(message.adminReply ?? '')
  const [replyError, setReplyError] = useState<string>()
  const closed = message.status === 'closed'
  const busy = status.pending || send.pending

  function submit() {
    if (!reply.trim()) {
      setReplyError('Write a reply first.')
      return
    }
    status.resetError()
    send.run(message.id, reply.trim())
  }

  function move(next: MessageStatus) {
    send.resetError()
    status.run(message.id, next)
  }

  return (
    <>
      <PageHeader
        title={message.subject}
        description={`Sent ${formatDateTime(message.createdAt)}`}
        actions={<StatusBadge status={message.status} config={MESSAGE_STATUS} />}
      />

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="space-y-5">
          <Card>
            <CardHeader title="Message" />
            <CardBody>
              <p className="text-sm leading-6 break-words whitespace-pre-line text-ink-soft">{message.message}</p>
            </CardBody>
          </Card>

          <Card>
            <CardHeader
              title="Reply"
              aside={message.repliedAt ? `Replied ${formatDateTime(message.repliedAt)}` : undefined}
            />
            <CardBody className="space-y-4">
              {!message.userId && (
                <p className="rounded-md bg-surface-muted px-3 py-2 text-[13px] text-ink-soft">
                  Sent without signing in, so this person can’t read a reply in the shop, and replies are not emailed.
                  Write to{' '}
                  <a className="font-medium break-all text-brand-600 hover:underline" href={`mailto:${message.email}`}>
                    {message.email}
                  </a>
                  .
                </p>
              )}
              {closed ? (
                <p className="text-sm break-words whitespace-pre-line text-ink-soft">
                  {message.adminReply || 'Closed without a reply.'}
                </p>
              ) : (
                <Field
                  label="Reply"
                  error={replyError}
                  hint={
                    message.userId
                      ? 'Shown on the member’s Messages page. Not emailed.'
                      : 'Kept as a record on this message.'
                  }
                >
                  <Textarea
                    rows={5}
                    maxLength={5000}
                    value={reply}
                    onChange={(event) => {
                      setReply(event.target.value)
                      setReplyError(undefined)
                    }}
                  />
                </Field>
              )}
              <FormError message={send.error ?? status.error} />
              <div className="flex flex-wrap justify-end gap-3">
                {message.status === 'new' && (
                  <Button variant="secondary" className="mr-auto" disabled={busy} onClick={() => move('in_progress')}>
                    Mark in progress
                  </Button>
                )}
                {closed ? (
                  <Button disabled={busy} onClick={() => move(message.adminReply ? 'replied' : 'new')}>
                    Reopen
                  </Button>
                ) : (
                  <>
                    <Button variant="secondary" disabled={busy} onClick={() => move('closed')}>
                      Close message
                    </Button>
                    <Button className="min-w-32" disabled={busy} onClick={submit}>
                      {send.pending ? 'Saving…' : message.adminReply ? 'Update reply' : 'Send reply'}
                    </Button>
                  </>
                )}
              </div>
            </CardBody>
          </Card>
        </div>

        <Card className="self-start">
          <CardHeader title="Sender" />
          <CardBody className="space-y-2.5 text-[13px]">
            <p className="text-sm font-semibold">{message.name}</p>
            <p className="break-words">{message.email}</p>
            {message.phone && <p>{message.phone}</p>}
            {message.userId ? (
              <p>
                <Link
                  to={paths.customer(message.userId)}
                  className="inline-flex items-center gap-1 text-xs font-medium text-brand-600 hover:underline"
                >
                  View customer <ArrowRight className="size-3" />
                </Link>
              </p>
            ) : (
              <p className="text-ink-muted">Not signed in.</p>
            )}
          </CardBody>
        </Card>
      </div>
    </>
  )
}
