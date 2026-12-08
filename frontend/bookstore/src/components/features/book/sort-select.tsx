"use client";

import { usePathname, useRouter } from "next/navigation";
import { Select } from "@/components/common/select";
import type { BookSort } from "@/types/book";

const options: { value: BookSort; label: string }[] = [
  { value: "featured", label: "Phổ biến nhất" },
  { value: "newest", label: "Mới nhất" },
  { value: "rating", label: "Đánh giá cao nhất" },
  { value: "price-asc", label: "Giá: thấp đến cao" },
  { value: "price-desc", label: "Giá: cao đến thấp" },
];

interface SortSelectProps {
  value: BookSort;
  /** Other query params to keep when the sort changes. */
  params: Record<string, string | undefined>;
}

export function SortSelect({ value, params }: SortSelectProps) {
  const router = useRouter();
  const pathname = usePathname();

  function handleChange(sort: string) {
    const query = new URLSearchParams();
    for (const [key, val] of Object.entries(params)) {
      if (val) query.set(key, val);
    }
    query.set("sort", sort);
    router.push(`${pathname}?${query}`);
  }

  return (
    <Select
      aria-label="Sắp xếp sách"
      options={options}
      value={value}
      onChange={(event) => handleChange(event.target.value)}
      className="w-48"
    />
  );
}
