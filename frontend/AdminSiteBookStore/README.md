# Bookstore Admin

Trang quản trị cửa hàng sách, code theo Figma **BookStore-Design** (phần Admin).

**Công nghệ:** Vite 8, React 19 (React Compiler), TypeScript, React Router 7 (data router), Tailwind CSS 4 và lucide-react.

```bash
npm install
npm run dev           # chạy dev server
npm run build         # type-check + build
npm run lint          # ESLint
npm run format        # Prettier (format:check để kiểm tra)
```

> Dữ liệu hiện là **mock trong bộ nhớ** (`src/mocks/`), nên tải lại trang sẽ reset về dữ liệu mẫu.
> Khi có backend, xem mục [Nối backend](#nối-backend).

## Màn hình

| Route | Màn hình (Figma) | Ghi chú |
| --- | --- | --- |
| `/` | 01 Dashboard | Tab Overview / Product insights |
| `/books` | 02 Books · List | Tab Books / Categories / Authors |
| `/books/new`, `/books/:id/edit` | 02a Add / 02b Edit | Dùng chung `BookForm` và dialog 02c Book details |
| `/books/categories` | 03 Categories | Dùng chung editor 03a cho tạo mới và chỉnh sửa |
| `/books/authors` | 03 Authors | Dùng chung editor 03b |
| `/orders`, `/orders/:id` | 04 Orders → 04a Detail | Dialog 04b Update fulfillment |
| `/customers`, `/customers/:id` | 05 Customers → 05a Detail | Trang chi tiết chỉ đọc |
| `/inventory` | 06 Inventory | Dialog 06a Adjust stock |
| `/reviews` | 07 Reviews | Dialog 07a duyệt review (Publish / Hide) |
| `/promotions` | 08 Promotions | Dùng chung editor 08a |
| `/reports` | 01 Reports | Tab Revenue / Orders / Best sellers |
| `/settings` | 01 Settings | Tab My account / Store |

## Cấu trúc thư mục

```text
src/
├── main.tsx                 # mount <RouterProvider>
├── index.css                # Tailwind + design tokens (màu, font) – sửa màu ở đây
├── app/
│   ├── router.tsx           # BẢNG ROUTE: path → loader + page + handle
│   ├── paths.ts             # mọi đường dẫn (paths.bookEdit(id)...)
│   ├── route-handle.ts      # kiểu metadata route: breadcrumb, searchable
│   ├── route-error.tsx      # trang lỗi / 404
│   └── app-loading.tsx
├── layouts/admin-layout/    # Sidebar + Topbar + Breadcrumbs (layout chung)
├── components/
│   ├── ui/                  # Button, Card, Badge, Dialog, Form, DataTable, Tabs, Pagination...
│   ├── list/                # useListView + ListPanel: khung chung cho MỌI trang danh sách
│   └── charts/              # TrendChart (SVG, không cần thư viện)
├── hooks/                   # useAction (gọi API + reload), useFormState, useEditorDialog
├── lib/                     # format tiền/ngày, cn(), StatusConfig, mock-collection
├── mocks/                   # dữ liệu mẫu – chỉ các file api.ts được import
└── features/<tên>/          # mỗi nghiệp vụ một thư mục
    ├── types.ts             # kiểu dữ liệu
    ├── api.ts               # lớp gọi dữ liệu (hiện là mock)
    ├── loaders.ts           # loader cho route
    ├── constants.ts         # StatusConfig (nhãn + màu badge), helper nghiệp vụ
    ├── components/          # component riêng của feature (dialog, form...)
    └── pages/               # page gắn vào route
```

### Luồng dữ liệu

```text
router.tsx ── loader ──► features/x/loaders.ts ──► features/x/api.ts ──► mocks/db.ts (sau này: HTTP)
                │
                ▼
          pages/x-page.tsx  ── useLoaderData()
                │
                └── thao tác ghi: useAction(api.update) ──► gọi API ──► tự chạy lại loader ──► UI cập nhật
```

## Quy ước

- **Trang danh sách.** Khai báo `ListViewConfig` gồm `searchText`, `tabs`, `filters`, `sorts` và mảng `columns`, rồi truyền vào `<ListPanel>`. Tìm kiếm, lọc, sắp xếp và phân trang đã có sẵn, từ khóa tìm kiếm được lưu trên URL (`?q=`). Ví dụ mẫu: `features/categories/pages/categories-page.tsx`.
- **Dialog chỉnh sửa.** Bọc `<Dialog>` quanh một component form con. Dialog chỉ mount nội dung khi mở, nên form luôn khởi tạo lại từ dữ liệu mới. Khi cùng một dialog dùng cho cả tạo mới và chỉnh sửa, dùng `useEditorDialog()`.
- **Trạng thái và badge.** Khai báo `StatusConfig` trong `constants.ts` của feature (vd. `FULFILLMENT_STATUS`) rồi dùng `<StatusBadge status config />`. Không hard-code nhãn hay màu trong page.
- **Màu sắc.** Chỉ dùng token trong `index.css` (`bg-brand-600`, `text-ink-muted`, `border-line`...), không viết mã hex trong component.
- **Đường dẫn.** Luôn dùng `paths.*`, không viết chuỗi `"/books/..."` trực tiếp.
- **File component** (`.tsx`) chỉ export component. Hàm và hằng số đặt trong file `.ts` riêng, để Fast Refresh hoạt động đúng.

### Thêm một trang mới

1. Tạo `features/<tên>/` gồm `types.ts`, `api.ts`, `loaders.ts` và `pages/<tên>-page.tsx`.
2. Thêm đường dẫn vào `app/paths.ts`.
3. Thêm route vào `app/router.tsx`, gồm `loader`, `Component` và `handle: { crumb }`.
4. Nếu trang cần xuất hiện ở sidebar, thêm mục vào `layouts/admin-layout/nav-items.ts`.

## Nối backend

1. Viết lại các file `features/*/api.ts` để gọi HTTP (vd. `fetch('/api/books')`), giữ nguyên tên hàm và kiểu trả về.
2. Báo lỗi bằng cách `throw new Error(message)`. `useAction` sẽ hiển thị message này trong form.
3. Khi API trả 404, ném `data(..., { status: 404 })` trong loader (xem `lib/loader-utils.ts`).
4. Xóa thư mục `src/mocks/` và `lib/mock-collection.ts`.
5. Nếu dữ liệu lớn, chuyển phần lọc và phân trang trong `components/list/use-list-view.ts` sang query phía server.

Upload ảnh bìa (`features/books/components/cover-picker.tsx`) hiện chỉ tạo URL xem trước trên trình duyệt, cần nối API upload thật.
