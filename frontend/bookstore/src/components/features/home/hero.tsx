import Image from "next/image";
import arrowRightWhite from "@/assets/icons/arrow-right-white.svg";
import heroBooks from "@/assets/images/hero-books.jpg";
import { ButtonLink } from "@/components/common/button";

const stats = [
  { value: "4,800+", label: "Ấn bản tuyển chọn" },
  { value: "100%", label: "Giấy không axit" },
  { value: "48h", label: "Đóng gói lưu trữ" },
];

export function Hero() {
  return (
    <section className="container-page pt-4 pb-12">
      <div className="grid items-center gap-8 lg:grid-cols-12">
        <div className="lg:col-span-6">
          <h1 className="mb-4 font-serif text-[40px] leading-[1.08] font-semibold tracking-[-1px] text-foreground sm:text-display">
            Những cuốn sách đồng hành cùng bạn
          </h1>
          <p className="mb-7 max-w-xl text-base leading-relaxed text-muted sm:text-lead">
            Tuyển tập những tác phẩm vượt thời gian, nghệ thuật in ấn tinh tế và bìa sách lưu trữ.
            Chúng tôi tuyển chọn những cuốn sách kết tinh trí tuệ và sự tỉ mỉ trong chế tác — để
            đồng hành cùng bạn qua nhiều năm tháng.
          </p>
          <div className="flex flex-wrap gap-4">
            <ButtonLink href="/books" className="shadow-md">
              Xem sách <Image src={arrowRightWhite} alt="" className="h-auto w-auto" />
            </ButtonLink>
            <ButtonLink href="/categories" variant="secondary">
              Khám phá danh mục
            </ButtonLink>
          </div>
          <dl className="mt-12 flex flex-wrap items-center gap-x-7 gap-y-4 pt-4">
            {stats.map((stat, index) => (
              <div key={stat.label} className="flex items-center gap-7">
                {index > 0 && <span className="h-8 w-px bg-line" aria-hidden="true" />}
                <div className="flex flex-col-reverse">
                  <dt className="text-caption font-semibold text-ink-soft uppercase">{stat.label}</dt>
                  <dd className="font-serif text-title font-semibold text-black">{stat.value}</dd>
                </div>
              </div>
            ))}
          </dl>
        </div>

        <div className="relative flex aspect-4/5 overflow-hidden rounded-card bg-cream p-7 shadow-xl sm:aspect-4/3 lg:col-span-6 lg:aspect-auto lg:h-145">
          <div className="relative flex-1 overflow-hidden">
            <Image
              src={heroBooks}
              alt="Chồng sách bìa vải kinh điển trên bàn đọc"
              fill
              priority
              sizes="(min-width: 1024px) 512px, 100vw"
              className="object-cover"
            />
          </div>
        </div>
      </div>
    </section>
  );
}
