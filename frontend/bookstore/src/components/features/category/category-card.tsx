import Image, { type StaticImageData } from "next/image";
import Link from "next/link";
import arrowRightSm from "@/assets/icons/arrow-right-sm.svg";
import businessIcon from "@/assets/icons/category-business.svg";
import fictionIcon from "@/assets/icons/category-fiction.svg";
import psychologyIcon from "@/assets/icons/category-psychology.svg";
import romanceIcon from "@/assets/icons/category-romance.svg";
import selfDevelopmentIcon from "@/assets/icons/category-self-development.svg";
import technologyIcon from "@/assets/icons/category-technology.svg";
import type { Category, CategoryIcon } from "@/types/book";

const icons: Record<CategoryIcon, StaticImageData> = {
  fiction: fictionIcon,
  business: businessIcon,
  technology: technologyIcon,
  psychology: psychologyIcon,
  "self-development": selfDevelopmentIcon,
  romance: romanceIcon,
};

interface CategoryCardProps {
  category: Category;
  index: number;
  bookCount?: number;
}

export function CategoryCard({ category, index, bookCount }: CategoryCardProps) {
  return (
    <Link
      href={`/categories/${category.slug}`}
      className="group flex flex-col rounded-card bg-surface px-7 pt-7 pb-7.75 shadow-card transition-shadow hover:shadow-md"
    >
      <div className="flex items-start justify-between">
        <span className="text-caption font-semibold text-muted">
          {String(index + 1).padStart(2, "0")}
        </span>
        <Image src={icons[category.slug as CategoryIcon] ?? fictionIcon} alt="" />
      </div>
      <h3 className="mt-4 font-serif text-title font-semibold text-black">{category.name}</h3>
      <p className="mt-0.5 text-meta leading-5.25 text-muted">{category.childNames.join(" · ")}</p>
      <span className="mt-4 inline-flex items-center gap-1 text-label font-semibold tracking-[0.88px] text-black">
        Browse Shelf
        {bookCount !== undefined && <span className="font-normal text-muted">({bookCount})</span>}
        <Image
          src={arrowRightSm}
          alt=""
          className="transition-transform group-hover:translate-x-0.5"
        />
      </span>
    </Link>
  );
}
