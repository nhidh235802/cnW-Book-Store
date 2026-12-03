import { useLoaderData } from 'react-router'
import { ServerListPanel } from '@/admin/components/list/server-list-panel'
import { StatusBadge } from '@/admin/components/ui/badge'
import { Button } from '@/admin/components/ui/button'
import { ConfirmDialog } from '@/admin/components/ui/confirm-dialog'
import { CellTitle, type Column } from '@/admin/components/ui/data-table'
import { FormError } from '@/admin/components/ui/form'
import { PageHeader } from '@/admin/components/ui/page-header'
import { useAction } from '@/admin/hooks/use-action'
import { useDeleteConfirm } from '@/admin/hooks/use-delete-confirm'
import { useEditorDialog } from '@/admin/hooks/use-editor-dialog'
import { formatDate } from '@/admin/lib/format'
import { promotionsApi } from '../api'
import { PromotionEditor } from '../components/promotion-editor'
import { PROMOTION_STATUS, formatDiscount, formatUsage } from '../constants'
import { PROMOTION_LIST, PROMOTION_SORTS, PROMOTION_TABS, TYPE_FILTER_OPTIONS } from '../list'
import type { promotionsLoader } from '../loaders'
import type { Promotion } from '../types'

export function PromotionsPage() {
  const { rows, meta, state, counts } = useLoaderData<typeof promotionsLoader>()
  const editor = useEditorDialog<Promotion>()
  const del = useDeleteConfirm<Promotion>(promotionsApi.remove)
  const toggle = useAction(promotionsApi.setActive, { refreshOnError: true })

  const columns: Column<Promotion>[] = [
    {
      key: 'code',
      header: 'Promotion',
      render: (promotion) => <CellTitle title={promotion.code} subtitle={promotion.description} />,
    },
    { key: 'discount', header: 'Discount', align: 'right', render: formatDiscount },
    {
      key: 'validity',
      header: 'Validity',
      render: (promotion) => (
        <span className="text-xs leading-5">
          {formatDate(promotion.startsAt)} –<br />
          {formatDate(promotion.endsAt)}
        </span>
      ),
    },
    {
      key: 'usage',
      header: 'Used / limit',
      render: (promotion) => <span className="text-xs">{formatUsage(promotion)}</span>,
    },
    {
      key: 'status',
      header: 'Status',
      render: (promotion) => <StatusBadge status={promotion.status} config={PROMOTION_STATUS} />,
    },
    {
      key: 'actions',
      header: 'Actions',
      render: (promotion) => (
        <div className="flex gap-2">
          <Button variant="subtle" size="sm" onClick={() => editor.openEdit(promotion)}>
            Edit
          </Button>
          {/* Nhãn theo isActive, không theo state: mã hết hạn vẫn đang "bật". */}
          <Button
            variant="secondary"
            size="sm"
            className="w-20"
            disabled={toggle.pending}
            aria-label={`${promotion.isActive ? 'Disable' : 'Enable'} ${promotion.code}`}
            onClick={() => toggle.run(promotion.id, !promotion.isActive)}
          >
            {promotion.isActive ? 'Disable' : 'Enable'}
          </Button>
          <Button variant="danger" size="sm" onClick={() => del.ask(promotion)}>
            Delete
          </Button>
        </div>
      ),
    },
  ]

  return (
    <>
      <PageHeader title="Promotions" actions={<Button onClick={editor.openCreate}>+ Create Promotion</Button>} />
      <div className={toggle.error ? 'mb-4' : undefined}>
        <FormError message={toggle.error} />
      </div>
      <ServerListPanel
        state={state}
        spec={PROMOTION_LIST}
        rows={rows}
        total={meta.total}
        tabs={PROMOTION_TABS.map((tab) => ({ ...tab, count: counts[tab.value] }))}
        columns={columns}
        getRowKey={(promotion) => promotion.id}
        noun="promotions"
        searchPlaceholder="Search by code or description"
        sorts={PROMOTION_SORTS}
        filters={[{ key: 'type', label: 'Discount type', options: TYPE_FILTER_OPTIONS }]}
      />
      <PromotionEditor open={editor.isOpen} promotion={editor.item} onClose={editor.close} />
      <ConfirmDialog
        {...del.dialogProps}
        title="Delete promotion"
        message={`Delete “${del.target?.code ?? ''}”? This cannot be undone. A code that has been used can't be deleted — disable it instead.`}
      />
    </>
  )
}
