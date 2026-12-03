import { useLoaderData, useNavigate } from 'react-router'
import { paths } from '@/admin/app/paths'
import { PageHeader } from '@/admin/components/ui/page-header'
import { useAction } from '@/admin/hooks/use-action'
import { booksApi } from '../api'
import { BookForm } from '../components/book-form'
import type { bookEditLoader } from '../loaders'
import type { BookInput } from '../types'

export function BookEditPage() {
  const { book } = useLoaderData<typeof bookEditLoader>()
  // key: đổi thẳng sang sách khác (vd. từ ô tìm kiếm) thì form và thông báo lỗi khởi tạo lại từ đầu.
  return <BookEditor key={book.id} />
}

function BookEditor() {
  const { book, options } = useLoaderData<typeof bookEditLoader>()
  const navigate = useNavigate()
  const update = useAction(booksApi.update)

  async function handleSubmit(input: BookInput) {
    if (await update.run(book.id, input)) navigate(paths.books)
  }

  return (
    <>
      <PageHeader title="Edit book" />
      <BookForm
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
