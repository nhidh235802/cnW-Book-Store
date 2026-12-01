import { useLoaderData } from 'react-router'
import { ListPanel } from '@/admin/components/list/list-panel'
import { byAsc, byDesc, byText, useListView, type ListViewConfig } from '@/admin/components/list/use-list-view'
import { StatusBadge } from '@/admin/components/ui/badge'
import { Button } from '@/admin/components/ui/button'
import { CellTitle, type Column } from '@/admin/components/ui/data-table'
import { PageHeader } from '@/admin/components/ui/page-header'
import { useEditorDialog } from '@/admin/hooks/use-editor-dialog'
import { formatDate } from '@/admin/lib/format'
import { PromotionEditor } from '../components/promotion-editor'
import { PROMOTION_STATUS, formatDiscount, formatUsage } from '../constants'
import type { promotionsLoader } from '../loaders'
import type { Promotion, PromotionStatus } from '../types'

const byStatus = (status: PromotionStatus) => (promotion: Promotion) => promotion.status === status

const LIST_CONFIG: ListViewConfig<Promotion> = {
  searchText: (promotion) => `${promotion.code} ${promotion.description}`,
  tabs: [
    { value: 'all', label: 'All' },
    { value: 'active', label: 'Active', predicate: byStatus('active') },
    { value: 'scheduled', label: 'Scheduled', predicate: byStatus('scheduled') },
    { value: 'expired', label: 'Expired', predicate: byStatus('expired') },
    { value: 'disabled', label: 'Disabled', predicate: byStatus('disabled') },
  ],
  filters: [
    { value: 'all', label: 'All types' },
    { value: 'percent', label: 'Percentage', predicate: (promotion) => promotion.discountType === 'percent' },
    { value: 'fixed', label: 'Fixed amount', predicate: (promotion) => promotion.discountType === 'fixed' },
  ],
  sorts: [
    { value: 'updated', label: 'Recently updated', compare: byDesc((promotion) => promotion.updatedAt) },
    { value: 'starts', label: 'Start date', compare: byAsc((promotion) => promotion.startsAt) },
    { value: 'code', label: 'Code A–Z', compare: byText((promotion) => promotion.code) },
    { value: 'usage', label: 'Most used', compare: byDesc((promotion) => promotion.usedCount) },
  ],
}

export function PromotionsPage() {
  const { promotions } = useLoaderData<typeof promotionsLoader>()
  const view = useListView(promotions, LIST_CONFIG)
  const editor = useEditorDialog<Promotion>()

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
        <Button variant="subtle" size="sm" onClick={() => editor.openEdit(promotion)}>
          Edit
        </Button>
      ),
    },
  ]

  return (
    <>
      <PageHeader title="Promotions" actions={<Button onClick={editor.openCreate}>+ Create Promotion</Button>} />
      <ListPanel
        view={view}
        showTabCounts
        columns={columns}
        getRowKey={(promotion) => promotion.id}
        noun="promotions"
        searchPlaceholder="Search promotions"
      />
      <PromotionEditor open={editor.isOpen} promotion={editor.item} onClose={editor.close} />
    </>
  )
}
