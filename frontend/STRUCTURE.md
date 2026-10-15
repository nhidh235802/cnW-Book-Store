# Cấu trúc Frontend – cnW-Book-Store

Thư mục `frontend` gồm **hai ứng dụng độc lập**:

| App | Thư mục | Mục đích | Công nghệ |
|---|---|---|---|
| Trang khách hàng | `bookstore/` | Website bán sách cho người dùng | Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS 4, React Compiler |
| Trang quản trị | `AdminSiteBookStore/` | Dashboard quản trị (sách, đơn hàng, …) | Vite 8, React 19, TypeScript, React Compiler |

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
└── AdminSiteBookStore/             # Vite – trang quản trị
    ├── public/                     # favicon.svg, icons.svg
    ├── src/
    │   ├── assets/                 # hero.png, react.svg, vite.svg
    │   ├── main.tsx                # Entry point, mount React vào #root
    │   ├── App.tsx                 # Component gốc
    │   ├── App.css
    │   └── index.css               # Style toàn cục
    ├── index.html                  # HTML entry của Vite
    ├── vite.config.ts              # Plugin React + React Compiler (babel)
    ├── eslint.config.js
    ├── tsconfig.json               # Project references
    ├── tsconfig.app.json           # TS cho code trong src
    ├── tsconfig.node.json          # TS cho file cấu hình (vite.config.ts)
    ├── package.json
    └── README.md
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

## Ghi chú

- Cả hai app mới ở trạng thái khởi tạo (template mặc định); chưa có components, services, hooks, routes riêng.
- Gợi ý mở rộng cho `bookstore/src`: `components/`, `lib/` (gọi API backend), `types/`, `hooks/`; trong `app/` thêm các route như `books/`, `cart/`, `login/`.
- Gợi ý cho `AdminSiteBookStore/src`: `pages/`, `components/`, `services/`, `routes/`.

