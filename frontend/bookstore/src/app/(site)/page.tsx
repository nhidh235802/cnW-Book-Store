import arrowUpRight from "@/assets/icons/arrow-up-right.svg";
import { SectionHeader } from "@/components/common/section-header";
import { BookCarouselRow } from "@/components/features/book/book-carousel-row";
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
    getBestSellers(10),
    getNewArrivals(10),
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
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
            {categories.slice(0, 6).map((category) => (
              <CategoryCard key={category.id} category={category} bookCount={category.bookCount} />
            ))}
          </div>
        </div>
      </section>

      <section className="section-y">
        <div className="container-page">
          <SectionHeader
            eyebrow="Được độc giả yêu thích"
            title="Sách bán chạy"
          />
          <BookCarouselRow books={bestSellers} label="Sách bán chạy" />
        </div>
      </section>

      <section className="section-y bg-cream">
        <div className="container-page">
          <SectionHeader
            eyebrow="Vừa lên kệ"
            title="Sách mới về"
            action={{ href: "/books?sort=newest", label: "Khám phá sách mới tuần này" }}
          />
          <BookCarouselRow books={newArrivals} label="Sách mới về" />
        </div>
      </section>

      <RecommendedBooks />

      <CuratorNote />

      <Newsletter />
    </>
  );
}
