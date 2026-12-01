import { useLoaderData, useNavigate } from 'react-router'
import { paths } from '@/admin/app/paths'
import { PageHeader } from '@/admin/components/ui/page-header'
import { useAction } from '@/admin/hooks/use-action'
import { booksApi } from '../api'
import { BookForm } from '../components/book-form'
import type { bookEditLoader } from '../loaders'
import type { BookInput } from '../types'

export function BookEditPage() {
  const { book, options } = useLoaderData<typeof bookEditLoader>()
  const navigate = useNavigate()
  const update = useAction(booksApi.update)

  async function handleSubmit(input: BookInput) {
    if (await update.run(book.id, input)) navigate(paths.books)
  }

  return (
    <>
      <PageHeader title="Edit book" />
      {/* key: đổi sang sách khác thì form khởi tạo lại từ đầu */}
      <BookForm
        key={book.id}
        book={book}
        options={options}
        submitLabel="Save changes"
        pending={update.pending}
        error={update.error}
        onSubmit={handleSubmit}
      />
    </>
  )
}
