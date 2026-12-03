import { Link, useLoaderData } from 'react-router'
import { paths } from '@/admin/app/paths'
import { ServerListPanel } from '@/admin/components/list/server-list-panel'
import { Badge, StatusBadge } from '@/admin/components/ui/badge'
import { Button, ButtonLink } from '@/admin/components/ui/button'
import { ConfirmDialog } from '@/admin/components/ui/confirm-dialog'
import type { Column } from '@/admin/components/ui/data-table'
import { PageHeader } from '@/admin/components/ui/page-header'
import { useDeleteConfirm } from '@/admin/hooks/use-delete-confirm'
import { formatDate, formatNumber } from '@/admin/lib/format'
import { blogApi } from '../api'
import { POST_STATUS } from '../constants'
import { POST_LIST, POST_SORTS, POST_TABS } from '../list'
import type { postsLoader } from '../loaders'
import type { Post } from '../types'

export function PostsListPage() {
  const { rows, meta, state, counts } = useLoaderData<typeof postsLoader>()
  const del = useDeleteConfirm<Post>(blogApi.remove)

  const columns: Column<Post>[] = [
    {
      key: 'title',
      header: 'Article',
      className: 'max-w-72',
      render: (post) => (
        <div className="flex flex-wrap items-center gap-2">
          <Link to={paths.blogEdit(post.id)} className="font-medium text-brand-600 hover:underline">
            {post.title}
          </Link>
          {post.isFeatured && <Badge>Featured</Badge>}
        </div>
      ),
    },
    { key: 'topic', header: 'Topic', render: (post) => post.topic || '—' },
    {
      key: 'published',
      header: 'Published',
      render: (post) => (post.publishedAt ? formatDate(post.publishedAt) : '—'),
    },
    { key: 'views', header: 'Views', render: (post) => formatNumber(post.viewCount) },
    { key: 'status', header: 'Status', render: (post) => <StatusBadge status={post.status} config={POST_STATUS} /> },
    {
      key: 'actions',
      header: 'Actions',
      className: 'w-44',
      render: (post) => (
        <div className="flex gap-2">
          <ButtonLink variant="subtle" size="sm" to={paths.blogEdit(post.id)}>
            Edit
          </ButtonLink>
          <Button variant="danger" size="sm" onClick={() => del.ask(post)}>
            Delete
          </Button>
        </div>
      ),
    },
  ]

  return (
    <>
      <PageHeader title="Blog" actions={<ButtonLink to={paths.blogNew}>+ Add Post</ButtonLink>} />
      <ServerListPanel
        state={state}
        spec={POST_LIST}
        rows={rows}
        total={meta.total}
        tabs={POST_TABS.map((tab) => ({ ...tab, count: counts[tab.value] }))}
        columns={columns}
        getRowKey={(post) => post.id}
        noun="posts"
        searchPlaceholder="Search by title or slug"
        sorts={POST_SORTS}
      />
      <ConfirmDialog
        {...del.dialogProps}
        title="Delete post"
        message={`Delete “${del.target?.title ?? ''}”? Readers who saved it will lose it. This cannot be undone.`}
      />
    </>
  )
}
