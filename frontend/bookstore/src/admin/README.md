# Bookstore Admin

Trang quản trị cửa hàng sách, code theo Figma **BookStore-Design** (phần Admin).

**Công nghệ:** chạy bên trong app Next.js của `frontend/bookstore` (xem `frontend/STRUCTURE.md`) dưới dạng SPA: React 19 (React Compiler), TypeScript, React Router 7 (data router, `basename: '/admin'`), Tailwind CSS 4 và lucide-react.

```bash
cd frontend/bookstore
npm install
npm run dev      # storefront http://localhost:3000, admin http://localhost:3000/admin
```

`API_URL` lấy từ `frontend/bookstore/.env` (dùng chung với storefront). Đường dẫn trong bảng dưới là đường dẫn **bên trong router**, trên trình duyệt có thêm tiền tố `/admin`.

> Cần chạy `backend/` và có tài khoản `role = admin` (cách tạo: `backend/docs/API.md` mục 3).

## Màn hình

| Route | Màn hình (Figma) | Ghi chú |
| --- | --- | --- |
| `/login?role=admin` (trang của storefront, không thuộc router này) | – | Tab Admin của trang đăng nhập chung; mọi route admin tự chuyển về đây khi chưa đăng nhập |
| `/` | 01 Dashboard | Tab Overview / Product insights; chọn kỳ 7 / 30 / 90 ngày hoặc 12 tháng (`?period=`) |
| `/books` | 02 Books · List | Tab Books / Categories / Authors / Publishers |
| `/books/new`, `/books/:id/edit` | 02a Add / 02b Edit | Dùng chung `BookForm` và dialog 02c Book details; thẻ Gallery cho ảnh phụ |
| `/books/categories` | 03 Categories | Dùng chung editor 03a cho tạo mới và chỉnh sửa; thứ tự trong shop, xóa hàng loạt |
| `/books/authors` | 03 Authors | Dùng chung editor 03b; ảnh tác giả, xóa hàng loạt |
| `/books/publishers` | – | Nhà xuất bản: tạo, sửa, xóa (chặn khi còn sách) |
| `/orders`, `/orders/:id` | 04 Orders → 04a Detail | Dialog 04b Update fulfillment; nút **Print slip** in phiếu giao hàng |
| `/return-requests`, `/return-requests/:id` | – | Duyệt / từ chối yêu cầu trả hàng, ảnh minh chứng |
| `/complaints`, `/complaints/:id` | – | Khiếu nại: tab theo trạng thái, lọc loại, ảnh; trả lời khi giải quyết / từ chối |
| `/messages`, `/messages/:id` | – | Tin từ form liên hệ: tab theo trạng thái, trả lời (không gửi email), đóng / mở lại |
| `/blog`, `/blog/new`, `/blog/:id/edit` | – | Bài blog: soạn bằng HTML, xem trước trong iframe sandbox, ảnh bìa; nháp / xuất bản / lưu trữ |
| `/customers`, `/customers/:id` | 05 Customers → 05a Detail | Chi tiết: ảnh, sửa tên/điện thoại, khóa (bắt buộc lý do) / mở khóa |
| `/inventory` | 06 Inventory | Dialog 06a Adjust stock (đặt lại / cộng / trừ) |
| `/inventory/imports`, `/inventory/imports/new`, `/inventory/imports/:id` | – | Phiếu nhập: danh sách, tạo (nhà cung cấp, dòng sách, giá nhập), chi tiết |
| `/inventory/books/:id` | – | Lịch sử biến động tồn kho của một cuốn |
| `/reviews` | 07 Reviews | Dialog 07a duyệt review (Approve / Reject); chọn nhiều dòng để duyệt / từ chối hàng loạt |
| `/promotions` | 08 Promotions | Dùng chung editor 08a; nút Enable / Disable trên từng dòng |
| `/reports` | 01 Reports | Khoảng ngày và gộp theo ngày / tuần / tháng (`?from=&to=&group=`); tab Revenue / Orders / Best sellers / Coupons; Export CSV |
| `/audit-logs` | – | Nhật ký hoạt động admin: tìm, lọc loại đối tượng và ngày, xem giá trị trước / sau (chỉ đọc) |
| `/settings` | 01 Settings | Tab My account (tên, điện thoại, ảnh, mật khẩu) / Store |

## Cấu trúc thư mục

```text
src/
├── admin-app.tsx / admin-root.tsx  # mount <RouterProvider> (client-only)
├── admin.css                # design tokens của admin – sửa màu ở đây
├── app/
│   ├── router.tsx           # BẢNG ROUTE: path → loader + page + handle
│   ├── paths.ts             # mọi đường dẫn (paths.bookEdit(id)...)
│   ├── route-handle.ts      # kiểu metadata route: breadcrumb, searchable
│   ├── route-error.tsx      # trang lỗi / 404
│   └── app-loading.tsx
├── layouts/admin-layout/    # Sidebar + Topbar + Breadcrumbs (layout chung)
├── components/
│   ├── ui/                  # Button, Card, Badge, Dialog, Form, DataTable, Tabs, Pagination...
│   ├── list/                # server-list + ServerListPanel: khung chung cho MỌI trang danh sách
│   └── charts/              # TrendChart (SVG, không cần thư viện)
├── hooks/                   # useAction (gọi API + reload), useDeleteConfirm, useFormState, useEditorDialog
├── lib/                     # http (gọi API + phiên đăng nhập), format tiền/ngày, cn(), StatusConfig
└── features/<tên>/          # mỗi nghiệp vụ một thư mục
    ├── types.ts             # kiểu dữ liệu
    ├── api.ts               # lớp gọi API, đổi DTO của backend sang kiểu của app
    ├── loaders.ts           # loader cho route
    ├── constants.ts         # StatusConfig (nhãn + màu badge), helper nghiệp vụ
    ├── list.ts              # tab, bộ lọc, sắp xếp của trang danh sách (ListSpec)
    ├── components/          # component riêng của feature (dialog, form...)
    └── pages/               # page gắn vào route
```

### Luồng dữ liệu

```text
router.tsx ── loader ──► features/x/loaders.ts ──► features/x/api.ts ──► lib/http.ts ──► /api/v1
                │
                ▼
          pages/x-page.tsx  ── useLoaderData()
                │
                └── thao tác ghi: useAction(api.update) ──► gọi API ──► tự chạy lại loader ──► UI cập nhật
```

## Quy ước

- **Trang danh sách.** Backend tìm kiếm, lọc, sắp xếp và phân trang; trạng thái nằm trên URL. Khai báo `ListSpec` trong `list.ts`; loader gọi `readListState` → `api.page(state)` → `pageRedirect`; trang truyền kết quả vào `<ServerListPanel>`. Ví dụ mẫu: `features/authors/` (đơn giản), `features/reviews/` (có tab và bộ lọc).
- **Xóa.** `useDeleteConfirm(api.remove)` + `<ConfirmDialog>`; lỗi backend (vd. 409) hiện trong hộp thoại.
- **Tìm nhanh** trên topbar: `layouts/admin-layout/global-search.tsx` + `features/search/` (`GET /admin/search`).
- **Chuông thông báo** trên topbar: `layouts/admin-layout/notification-bell.tsx` + `features/notifications/` (`GET /admin/notifications`). Đếm đơn chờ xác nhận, yêu cầu trả hàng mới, khiếu nại mới, tin liên hệ mới, review chờ duyệt; mỗi dòng mở danh sách đã lọc. Tải lại khi chuyển trang, sau mỗi thao tác ghi và mỗi 60 giây; không có trạng thái đã đọc.
- **Dialog chỉnh sửa.** Bọc `<Dialog>` quanh một component form con. Dialog chỉ mount nội dung khi mở, nên form luôn khởi tạo lại từ dữ liệu mới. Khi cùng một dialog dùng cho cả tạo mới và chỉnh sửa, dùng `useEditorDialog()`.
- **Trạng thái và badge.** Khai báo `StatusConfig` trong `constants.ts` của feature (vd. `FULFILLMENT_STATUS`) rồi dùng `<StatusBadge status config />`. Không hard-code nhãn hay màu trong page.
- **Màu sắc.** Chỉ dùng token trong `admin.css` (`bg-brand-600`, `text-ink-muted`, `border-line`...), không viết mã hex trong component.
- **Đường dẫn.** Luôn dùng `paths.*`, không viết chuỗi `"/books/..."` trực tiếp.
- **File component** (`.tsx`) chỉ export component. Hàm và hằng số đặt trong file `.ts` riêng, để Fast Refresh hoạt động đúng.

### Thêm một trang mới

1. Tạo `features/<tên>/` gồm `types.ts`, `api.ts`, `loaders.ts` và `pages/<tên>-page.tsx`.
2. Thêm đường dẫn vào `app/paths.ts`.
3. Thêm route vào `app/router.tsx`, gồm `loader`, `Component` và `handle: { crumb }`.
4. Nếu trang cần xuất hiện ở sidebar, thêm mục vào `layouts/admin-layout/nav-items.ts`.

## Kết nối backend

- Trình duyệt luôn gọi `/api/v1` cùng origin. Next (`next.config.ts` → `rewrites`) chuyển tiếp tới `API_URL` trong `.env`, cả khi dev lẫn khi deploy.
- `lib/http.ts` giữ access token trong bộ nhớ, tự refresh bằng cookie HttpOnly và ném redirect về `/login?role=admin` (trang đăng nhập của storefront) khi hết phiên.
- Báo lỗi bằng `throw new Error(message)`; `useAction` hiển thị message trong form. Trong loader, bọc `orNotFound(...)` để 404 ra trang "Not found".
- `PUT` của backend ghi đè cả bản ghi: hàm `toBody` phải gửi đủ mọi trường, kể cả trường form không sửa.
- Bảng dữ liệu luôn dùng `http.getPage` (một trang). Dropdown lấy dữ liệu từ `GET /admin/lookups`.
