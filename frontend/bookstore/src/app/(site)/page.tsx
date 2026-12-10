import Link from "next/link";
import arrowUpRight from "@/assets/icons/arrow-up-right.svg";
import { Icon, type IconName } from "@/components/common/icon";
import { SectionHeader } from "@/components/common/section-header";
import { BookCarouselRow } from "@/components/features/book/book-carousel-row";
import { RecommendedBooks } from "@/components/features/book/recommended-books";
import { CuratorNote } from "@/components/features/home/curator-note";
import { Hero } from "@/components/features/home/hero";
import { Newsletter } from "@/components/features/home/newsletter";
import {
  getBestSellers,
  getCategories,
  getNewArrivals,
} from "@/lib/api/catalog";

const CATEGORY_ICONS: Record<string, IconName> = {
  "sach-thieu-nhi": "book-open",
  "tieu-thuyet": "book-open",
  "hoi-ky-tu-truyen": "bookmark",
  "trinh-tham-bi-an": "search",
  "phi-hu-cau-ky-nang": "target",
  "lang-man": "heart",
  "khoa-hoc-vien-tuong-ky-ao": "monitor",
  "van-hoc-tuoi-moi-lon": "sprout",
};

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
            title="Kệ sách được tuyển chọn"
            action={{ href: "/categories", label: "Xem tất cả danh mục", icon: arrowUpRight }}
          />
          <div className="overflow-hidden rounded-2xl border border-line bg-[#FCFBF7] shadow-sm">
            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6">
              {categories.slice(0, 12).map((category) => (
                <Link
                  key={category.id}
                  href={`/categories/${category.slug}`}
                  className="group flex flex-col items-center justify-center border-r border-b border-line/70 p-5 text-center transition-all duration-200 hover:-translate-y-0.5 hover:bg-white hover:shadow-md"
                >
                  <span className="mb-3 flex size-16 items-center justify-center rounded-full bg-[#F2EDE4] p-3 transition-transform duration-200 group-hover:scale-105">
                    <Icon
                      name={CATEGORY_ICONS[category.slug] ?? "book-open"}
                      size={28}
                      className="text-primary"
                    />
                  </span>
                  <span className="line-clamp-2 font-sans text-xs leading-snug font-medium text-stone-800 group-hover:text-primary sm:text-sm">
                    {category.name}
                  </span>
                </Link>
              ))}
            </div>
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
