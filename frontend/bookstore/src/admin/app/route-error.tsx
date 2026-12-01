import { isRouteErrorResponse, useRouteError } from 'react-router'
import { paths } from './paths'
import { ButtonLink } from '@/admin/components/ui/button'

/** Hiển thị khi loader/route ném lỗi – kể cả 404 (không tìm thấy bản ghi hoặc URL sai). */
export function RouteError() {
  const error = useRouteError()
  const notFound = isRouteErrorResponse(error) && error.status === 404

  const title = notFound ? 'Page not found' : 'Something went wrong'
  const message = notFound
    ? "The page or record you're looking for doesn't exist or has been removed."
    : error instanceof Error
      ? error.message
      : 'An unexpected error occurred. Please try again.'

  return (
    <div className="mx-auto max-w-md py-24 text-center">
      <p className="text-sm font-semibold text-brand-600">{notFound ? '404' : 'Error'}</p>
      <h1 className="mt-2 text-2xl font-semibold">{title}</h1>
      <p className="mt-3 text-ink-muted">{message}</p>
      <ButtonLink to={paths.dashboard} className="mt-8">
        Back to dashboard
      </ButtonLink>
    </div>
  )
}
