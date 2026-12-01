import { useLoaderData, useNavigate } from 'react-router'
import { paths } from '@/admin/app/paths'
import { PageHeader } from '@/admin/components/ui/page-header'
import { useAction } from '@/admin/hooks/use-action'
import { booksApi } from '../api'
import { BookForm } from '../components/book-form'
import type { bookCreateLoader } from '../loaders'
import type { BookInput } from '../types'

export function BookCreatePage() {
  const { options } = useLoaderData<typeof bookCreateLoader>()
  const navigate = useNavigate()
  const create = useAction(booksApi.create)

  async function handleSubmit(input: BookInput) {
    if (await create.run(input)) navigate(paths.books)
  }

  return (
    <>
      <PageHeader title="Add book" />
      <BookForm
        options={options}
        submitLabel="Create book"
        pending={create.pending}
        error={create.error}
        onSubmit={handleSubmit}
      />
    </>
  )
}
