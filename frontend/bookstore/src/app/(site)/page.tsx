import arrowUpRight from "@/assets/icons/arrow-up-right.svg";
import { SectionHeader } from "@/components/common/section-header";
import { BlogCard } from "@/components/features/blog/blog-card";
import { BookCard } from "@/components/features/book/book-card";
import { RecommendedBooks } from "@/components/features/book/recommended-books";
import { CategoryCard } from "@/components/features/category/category-card";
import { CuratorNote } from "@/components/features/home/curator-note";
import { Hero } from "@/components/features/home/hero";
import { Newsletter } from "@/components/features/home/newsletter";
import {
  getBestSellers,
  getBlogPosts,
  getCategories,
  getNewArrivals,
} from "@/lib/api/catalog";

export default async function HomePage() {
  const [categories, bestSellers, newArrivals, posts] = await Promise.all([
    getCategories(),
    getBestSellers(5),
    getNewArrivals(4),
    getBlogPosts(3),
  ]);

  return (
    <>
      <Hero />

      <section className="section-y bg-cream">
        <div className="container-page">
          <SectionHeader
            eyebrow="Taxonomy & discipline"
            title="Curated Shelves"
            action={{ href: "/categories", label: "View complete catalogue index", icon: arrowUpRight }}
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
            eyebrow="Read worldwide"
            title="Best Sellers"
            aside="Essential titles that have consistently shaped contemporary discourse, republished in tactile archival bindings."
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
            eyebrow="Fresh from press"
            title="New Arrivals"
            action={{ href: "/books?sort=newest", label: "Explore this week’s unboxings" }}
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

      <section className="section-y bg-cream">
        <div className="container-page">
          <SectionHeader
            eyebrow="Essays & inquiries"
            title="The Literary Journal"
            action={{ href: "/blogs", label: "Read all archival dispatches" }}
          />
          <div className="grid gap-6 md:grid-cols-3 lg:gap-8">
            {posts.map((post) => (
              <BlogCard key={post.id} post={post} />
            ))}
          </div>
        </div>
      </section>

      <Newsletter />
    </>
  );
}
