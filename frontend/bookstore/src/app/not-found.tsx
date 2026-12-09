import { ButtonLink } from "@/components/common/button";
import { Footer } from "@/components/layout/footer";
import { Header } from "@/components/layout/header";

// The root layout has no chrome (the admin area skips it), so the global 404 adds its own.
export default function NotFound() {
  return (
    <>
      <Header />
      <main className="flex flex-1 flex-col">
        <div className="container-page flex flex-1 flex-col items-center justify-center py-24 text-center">
          <p className="eyebrow">Lỗi 404</p>
          <h1 className="mt-3 font-serif text-4xl">Không tìm thấy trang này</h1>
          <p className="mt-3 max-w-md text-sm text-muted">
            Trang bạn tìm có thể đã được chuyển đi hoặc không còn khả dụng.
          </p>
          <ButtonLink href="/books" className="mt-8">
            Khám phá cửa hàng
          </ButtonLink>
        </div>
      </main>
      <Footer />
    </>
  );
}
