import { useNavigate } from 'react-router'
import { paths } from '@/admin/app/paths'
import { PageHeader } from '@/admin/components/ui/page-header'
import { useAction } from '@/admin/hooks/use-action'
import { blogApi } from '../api'
import { PostForm } from '../components/post-form'
import type { PostInput } from '../types'

export function PostCreatePage() {
  const navigate = useNavigate()
  const create = useAction(blogApi.create)

  async function handleSubmit(input: PostInput) {
    if (await create.run(input)) navigate(paths.blog)
  }

  return (
    <>
      <PageHeader title="Add post" />
      <PostForm submitLabel="Create post" pending={create.pending} error={create.error} onSubmit={handleSubmit} />
    </>
  )
}
