import { redirect, type LoaderFunctionArgs } from 'react-router'
import { paths } from '@/app/paths'
import { http, session, type AdminProfile } from '@/lib/http'

/** Loader của layout: mọi trang quản trị đều cần phiên admin. */
export async function adminLoader() {
  return { admin: await http.get<AdminProfile>('/admin/auth/me') }
}

/** Chỉ nhận đường dẫn nội bộ để tránh open redirect. */
export function safeNext(next: string | null): string {
  return next && /^\/(?![/\\])/.test(next) ? next : paths.dashboard
}

/** Đã đăng nhập thì bỏ qua trang login. */
export async function loginLoader({ request }: LoaderFunctionArgs) {
  const signedIn = await session.restore().catch(() => false)
  if (signedIn) throw redirect(safeNext(new URL(request.url).searchParams.get('next')))
  return null
}
