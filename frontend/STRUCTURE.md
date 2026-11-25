# Cấu trúc Frontend – cnW-Book-Store

Thư mục `frontend` gồm **hai ứng dụng độc lập**:

| App | Thư mục | Mục đích | Công nghệ |
|---|---|---|---|
| Trang khách hàng | `bookstore/` | Website bán sách cho người dùng | Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS 4, React Compiler |
| Trang quản trị | `AdminSiteBookStore/` | Dashboard quản trị (sách, đơn hàng, …) | Vite 8, React 19, TypeScript, React Router 7, Tailwind CSS 4, React Compiler |

## Cây thư mục

```
frontend/
├── .gitignore
├── bookstore/                      # Next.js – trang khách hàng
│   ├── public/                     # Static assets (svg mặc định của Next)
│   ├── src/
│   │   ├── app/                    # App Router
│   │   │   ├── layout.tsx          # Root layout
│   │   │   ├── page.tsx            # Trang chủ "/"
│   │   │   ├── globals.css         # CSS toàn cục (Tailwind)
│   │   │   └── favicon.ico
│   │   └── middleware.ts           # Next middleware (hiện đang trống)
│   ├── AGENTS.md                   # Hướng dẫn cho AI agent
│   ├── eslint.config.mjs           # Cấu hình ESLint
│   ├── next-env.d.ts
│   ├── next.config.ts              # cacheComponents, partialPrefetching, reactCompiler, Turbopack + Tailwind
│   ├── package.json
│   ├── tsconfig.json
│   └── README.md
└── AdminSiteBookStore/             # Vite – trang quản trị (chi tiết: AdminSiteBookStore/README.md)
    ├── public/covers/              # Ảnh bìa mẫu
    ├── src/
    │   ├── app/                    # router.tsx (bảng route), paths.ts, trang lỗi
    │   ├── layouts/admin-layout/   # Sidebar + Topbar + Breadcrumbs
    │   ├── components/             # ui/ (Button, Dialog, DataTable...), list/ (khung trang danh sách), charts/
    │   ├── hooks/                  # useAction, useFormState, useEditorDialog
    │   ├── lib/                    # format, StatusConfig, mock-collection
    │   ├── mocks/                  # Dữ liệu mẫu (thay bằng API khi có backend)
    │   ├── features/               # dashboard, books, categories, authors, orders, customers,
    │   │                           # inventory, reviews, promotions, reports, settings
    │   ├── main.tsx
    │   └── index.css               # Tailwind + design tokens
    ├── vite.config.ts              # React Compiler, Tailwind, alias @ → src
    ├── .prettierrc.json
    └── README.md                   # Kiến trúc, quy ước, cách thêm trang
```

## Scripts

**bookstore** (`cd bookstore`)
- `npm run dev` – chạy dev server (Next.js)
- `npm run build` / `npm start` – build và chạy production
- `npm run lint` – ESLint

**AdminSiteBookStore** (`cd AdminSiteBookStore`)
- `npm run dev` – chạy dev server (Vite)
- `npm run build` – `tsc -b && vite build`
- `npm run preview` – xem bản build
- `npm run lint` – ESLint
- `npm run format` – Prettier

## Ghi chú

- `AdminSiteBookStore` đã có đủ các màn hình theo Figma (phần Admin) và đang dùng dữ liệu mock. Xem `AdminSiteBookStore/README.md`.
- Gợi ý mở rộng cho `bookstore/src`: `components/`, `lib/` (gọi API backend), `types/`, `hooks/`; trong `app/` thêm các route như `books/`, `cart/`, `login/`.

