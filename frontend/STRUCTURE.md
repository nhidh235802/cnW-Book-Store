# Cấu trúc Frontend – cnW-Book-Store

Thư mục `frontend/bookstore` là **một app Next.js duy nhất** phục vụ cả hai vai trò. Chạy một terminal:

```
cd frontend/bookstore
npm run dev        # http://localhost:3000
```

| Khu vực | URL | Mã nguồn | Ghi chú |
|---|---|---|---|
| Trang khách hàng | `/`, `/books`, `/cart`, `/account`, … | `src/app/(site)/`, `src/components/`, `src/lib/` | Server Components, có header/footer |
| Trang quản trị | `/admin/*` | `src/admin/` + `src/app/admin/` | SPA React Router chạy hoàn toàn ở trình duyệt, nằm trong một route catch-all của Next |
| Đăng nhập (cả hai vai trò) | `/login`, `/login?role=admin` | `src/components/features/auth/login-panel.tsx` | Có nút chuyển **Member / Admin** |

## Cây thư mục (rút gọn)

```
frontend/bookstore/src/
├── app/
│   ├── layout.tsx              # Root layout: chỉ có <html>, <body>, font
│   ├── globals.css             # Tailwind + token storefront; import ../admin/admin.css
│   ├── not-found.tsx           # 404 toàn cục (tự gắn header/footer)
│   ├── (site)/                 # Nhóm route của storefront
│   │   ├── layout.tsx          # Header + <main> + Footer
│   │   ├── page.tsx            # Trang chủ
│   │   ├── (shop) (account) (auth) (checkout)/
│   ├── admin/
│   │   ├── layout.tsx          # Khung admin: font Inter, class .admin-root, noindex
│   │   └── [[...slug]]/page.tsx  # Mount <AdminApp /> cho mọi đường dẫn dưới /admin
│   └── session/                # Route handler đặt cookie phiên của khách
├── admin/                      # Toàn bộ app quản trị (chi tiết: admin/README.md)
│   ├── admin-app.tsx           # next/dynamic { ssr: false } → admin-root.tsx
│   ├── admin-root.tsx          # RouterProvider
│   ├── admin.css               # Token admin (xem "Giao diện" bên dưới)
│   ├── app/                    # router.tsx (basename '/admin'), paths.ts, trang lỗi
│   ├── features/ components/ hooks/ layouts/ lib/
├── components/ lib/ types/     # Storefront
└── proxy.ts                    # Làm mới phiên khách cho /account, /checkout
```

Alias `@/*` trỏ tới `src/`. Mã admin import bằng `@/admin/...`.

## Hai cách đăng nhập (giữ riêng vì backend có hai cổng auth)

| | Member | Admin |
|---|---|---|
| Endpoint | `POST /auth/login` (qua route handler `/session/login`) | `POST /admin/auth/login` (gọi trực tiếp từ trình duyệt) |
| Phiên | Cookie `cnw_*` do Next đặt, `proxy.ts` làm mới | Access token trong bộ nhớ + cookie refresh HttpOnly do backend đặt (tên/path riêng, không đè nhau) |
| Bảo vệ route | `proxy.ts` chuyển về `/login?next=…` | `adminLoader` gọi `/admin/auth/me`; mất phiên → `/login?role=admin&next=/admin/…` |
| Sau khi đăng nhập | `/account` (hoặc `next`) | `/admin` (hoặc `next` nếu bắt đầu bằng `/admin`) |

Đăng xuất/đổi mật khẩu của admin tải lại cả trang tới `/login?role=admin` để xóa access token còn trong bộ nhớ.

## Giao diện: hai bộ màu, một Tailwind

Cả hai site dùng chung một file Tailwind (`globals.css`). Token admin không trùng tên thì nằm trong `@theme` của `admin/admin.css`. Năm token trùng tên nhưng khác giá trị (`line`, `ink-soft`, `accent`, `accent-soft`, `font-sans`) chỉ bị ghi đè trong `.admin-root`, nên storefront giữ nguyên màu. Thêm token admin mới: nếu storefront đã có tên đó thì đặt trong `.admin-root`, nếu chưa thì đặt trong `@theme`.

## Scripts (trong `frontend/bookstore`)

- `npm run dev` – chạy cả storefront và admin
- `npm run build` / `npm start` – cần backend chạy khi build (các trang storefront gọi API lúc prerender)
- `npm run lint`

## Ghi chú

- `API_URL` trong `frontend/bookstore/.env` dùng cho cả hai: Next rewrite `/api/v1/*` sang backend nên trình duyệt gọi cùng origin, không cần CORS.
- App admin Vite cũ (`AdminSiteBookStore`) đã được gộp vào đây; mã nằm ở `src/admin/`.
