import arrowUpRight from "@/assets/icons/arrow-up-right.svg";
import { SectionHeader } from "@/components/common/section-header";
import { BookCard } from "@/components/features/book/book-card";
import { RecommendedBooks } from "@/components/features/book/recommended-books";
import { CategoryCard } from "@/components/features/category/category-card";
import { CuratorNote } from "@/components/features/home/curator-note";
import { Hero } from "@/components/features/home/hero";
import { Newsletter } from "@/components/features/home/newsletter";
import {
  getBestSellers,
  getCategories,
  getNewArrivals,
} from "@/lib/api/catalog";

export default async function HomePage() {
  const [categories, bestSellers, newArrivals] = await Promise.all([
    getCategories(),
    getBestSellers(5),
    getNewArrivals(4),
  ]);

  return (
    <>
      <Hero />

      <section className="section-y bg-cream">
        <div className="container-page">
          <SectionHeader
            eyebrow="Phân loại & chủ đề"
            title="Kệ sách được tuyển chọn"
            action={{ href: "/categories", label: "Xem tất cả danh mục", icon: arrowUpRight }}
          />
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 lg:gap-8">
            {categories.slice(0, 6).map((category, index) => (
              <CategoryCard key={category.id} category={category} index={index} bookCount={category.bookCount} />
            ))}
          </div>
        </div>
      </section>

      <section className="section-y">
        <div className="container-page">
          <SectionHeader
            eyebrow="Được độc giả yêu thích"
            title="Sách bán chạy"
            aside="Những tác phẩm kinh điển định hình tư tưởng đương đại, được tái bản với bìa sách lưu trữ tinh tế."
          />
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
            {bestSellers.map((book) => (
              <BookCard key={book.id} book={book} />
            ))}
          </div>
        </div>
      </section>

      <section className="section-y bg-cream">
        <div className="container-page">
          <SectionHeader
            eyebrow="Vừa lên kệ"
            title="Sách mới về"
            action={{ href: "/books?sort=newest", label: "Khám phá sách mới tuần này" }}
          />
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4 lg:gap-8">
            {newArrivals.map((book) => (
              <BookCard key={book.id} book={book} variant="feature" />
            ))}
          </div>
        </div>
      </section>

      <RecommendedBooks />

      <CuratorNote />

      <Newsletter />
    </>
  );
}
