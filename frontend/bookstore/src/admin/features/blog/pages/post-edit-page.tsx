import { useLoaderData, useNavigate } from 'react-router'
import { paths } from '@/admin/app/paths'
import { PageHeader } from '@/admin/components/ui/page-header'
import { useAction } from '@/admin/hooks/use-action'
import { blogApi } from '../api'
import { PostForm } from '../components/post-form'
import type { postEditLoader } from '../loaders'
import type { PostInput } from '../types'

export function PostEditPage() {
  const { post } = useLoaderData<typeof postEditLoader>()
  // key: đổi sang bài khác thì form và thông báo lỗi khởi tạo lại từ đầu.
  return <PostEditor key={post.id} />
}

function PostEditor() {
  const { post } = useLoaderData<typeof postEditLoader>()
  const navigate = useNavigate()
  const update = useAction(blogApi.update)

  async function handleSubmit(input: PostInput) {
    if (await update.run(post.id, input)) navigate(paths.blog)
  }

  return (
    <>
      <PageHeader title="Edit post" />
      <PostForm
        post={post}
        submitLabel="Save changes"
        pending={update.pending}
        error={update.error}
        onSubmit={handleSubmit}
      />
    </>
  )
}
