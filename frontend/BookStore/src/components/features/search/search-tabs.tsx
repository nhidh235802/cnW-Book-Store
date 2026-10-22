import Link from "next/link";
import { cn } from "@/lib/utils/cn";

export type SearchTab = "all" | "books" | "authors" | "categories";

interface SearchTabsProps {
  q: string;
  active: SearchTab;
  counts: Record<Exclude<SearchTab, "all">, number>;
}

export function SearchTabs({ q, active, counts }: SearchTabsProps) {
  const total = counts.books + counts.authors + counts.categories;
  const tabs: { id: SearchTab; label: string; count: number }[] = [
    { id: "all", label: "All", count: total },
    { id: "books", label: "Books", count: counts.books },
    { id: "authors", label: "Authors", count: counts.authors },
    { id: "categories", label: "Categories", count: counts.categories },
  ];

  return (
    <div role="tablist" className="flex gap-6 overflow-x-auto border-b border-line">
      {tabs.map((tab) => (
        <Link
          key={tab.id}
          role="tab"
          aria-selected={tab.id === active}
          href={`/search?q=${encodeURIComponent(q)}${tab.id === "all" ? "" : `&tab=${tab.id}`}`}
          className={cn(
            "-mb-px border-b-2 pb-3 text-sm whitespace-nowrap transition-colors",
            tab.id === active
              ? "border-foreground text-foreground"
              : "border-transparent text-muted hover:text-foreground",
          )}
        >
          {tab.label} <span className="text-xs text-muted">({tab.count})</span>
        </Link>
      ))}
    </div>
  );
}
