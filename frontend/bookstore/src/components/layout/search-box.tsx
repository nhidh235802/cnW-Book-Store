"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import type { FormEvent } from "react";
import searchIcon from "@/assets/icons/search.svg";
import { cn } from "@/lib/utils/cn";

export function SearchBox({ className }: { className?: string }) {
  const router = useRouter();

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const q = new FormData(event.currentTarget).get("q")?.toString().trim();
    if (q) router.push(`/search?q=${encodeURIComponent(q)}`);
  }

  return (
    <form role="search" onSubmit={handleSubmit} className={cn("relative", className)}>
      <input
        type="search"
        name="q"
        placeholder="Search books, authors, publishers..."
        aria-label="Search books"
        className="h-9 w-full bg-surface pr-10 pl-4 text-meta shadow-input outline-none placeholder:text-subtle focus:ring-1 focus:ring-foreground/30 [&::-webkit-search-cancel-button]:hidden"
      />
      <button
        type="submit"
        aria-label="Search"
        className="absolute top-1/2 right-4 flex -translate-y-1/2 items-center"
      >
        <Image src={searchIcon} alt="" />
      </button>
    </form>
  );
}
