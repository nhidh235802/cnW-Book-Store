"use client";

import { usePathname, useRouter } from "next/navigation";
import { useOptimistic, useState, useTransition, type ReactNode } from "react";
import { Stars } from "@/components/common/rating";
import { bookFilterParams } from "@/lib/utils/book-filters";
import { cn } from "@/lib/utils/cn";
import type { BookFacets, BookFilters, BookSort } from "@/types/book";

const PRICE_STEP = 1000;
const RATINGS = [4, 3];

interface BookFiltersPanelProps {
  filters: BookFilters;
  facets: BookFacets;
  sort: BookSort;
}

/** Catalogue sidebar. The URL holds the state, so results can be shared and the back button works. */
export function BookFiltersPanel({ filters, facets, sort }: BookFiltersPanelProps) {
  const router = useRouter();
  const pathname = usePathname();
  const [pending, startTransition] = useTransition();
  // Ticks boxes immediately while the new results load.
  const [current, setCurrent] = useOptimistic(filters);
  const [open, setOpen] = useState(false);

  function apply(next: BookFilters) {
    // Changing a filter drops `page`, which goes back to the first page.
    const query = new URLSearchParams();
    for (const [key, value] of Object.entries(bookFilterParams(next, sort))) {
      if (value) query.set(key, value);
    }
    const qs = query.toString();
    startTransition(() => {
      setCurrent(next);
      router.push(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    });
  }

  const update = (patch: Partial<BookFilters>) => apply({ ...current, ...patch });
  const activeCount = [
    current.category,
    current.minPrice ?? current.maxPrice,
    current.minRating,
    current.inStock,
    current.authorId,
    current.publisherId,
  ].filter((value) => value !== undefined).length;

  return (
    <aside aria-label="Book filters" aria-busy={pending} className="self-start bg-cream p-6">
      <div className="flex items-center justify-between gap-3">
        <h2 className="font-serif text-card-title font-semibold text-black">Filters</h2>
        <div className="flex items-center gap-4">
          <button
            type="button"
            onClick={() => apply({})}
            disabled={activeCount === 0}
            className="text-label font-medium tracking-[0.55px] text-muted uppercase transition-colors hover:text-black disabled:opacity-50 disabled:hover:text-muted"
          >
            Clear all
          </button>
          <button
            type="button"
            aria-expanded={open}
            aria-controls="book-filter-groups"
            onClick={() => setOpen(!open)}
            className="text-label font-semibold tracking-[0.55px] text-black uppercase lg:hidden"
          >
            {open ? "Hide" : activeCount > 0 ? `Show (${activeCount})` : "Show"}
          </button>
        </div>
      </div>

      <div id="book-filter-groups" className={cn("mt-5 space-y-7 lg:block", !open && "hidden")}>
        <Group title="Categories">
          {facets.categories.map((category) => (
            <Option
              key={category.id}
              type="checkbox"
              name="category"
              checked={current.category === category.slug}
              onSelect={(checked) => update({ category: checked ? category.slug : undefined })}
              count={category.count}
            >
              {category.name}
            </Option>
          ))}
        </Group>

        <NameFilter
          title="Authors"
          name="authorId"
          options={facets.authors}
          chosen={current.authorId}
          onChoose={(authorId) => update({ authorId })}
        />

        <NameFilter
          title="Publishers"
          name="publisherId"
          options={facets.publishers}
          chosen={current.publisherId}
          onChoose={(publisherId) => update({ publisherId })}
        />

        {facets.priceRange && (
          <Group title="Price range">
            <PriceRange
              bounds={facets.priceRange}
              min={current.minPrice}
              max={current.maxPrice}
              onCommit={(minPrice, maxPrice) => update({ minPrice, maxPrice })}
            />
          </Group>
        )}

        <Group title="Rating">
          {RATINGS.map((rating) => (
            <Option
              key={rating}
              type="radio"
              name="minRating"
              checked={current.minRating === rating}
              onSelect={(checked) => update({ minRating: checked ? rating : undefined })}
            >
              <span className="flex items-center gap-3">
                <Stars value={rating} size={14} />
                <span>{rating}★ &amp; above</span>
              </span>
            </Option>
          ))}
        </Group>

        <Group title="Availability">
          <Option
            type="checkbox"
            name="inStock"
            checked={current.inStock === true}
            onSelect={(checked) => update({ inStock: checked || undefined })}
            count={facets.inStockCount}
          >
            In Stock
          </Option>
        </Group>
      </div>
    </aside>
  );
}

interface NameFilterProps {
  title: string;
  name: string;
  options: BookFacets["authors"];
  chosen: string | undefined;
  onChoose: (id: string | undefined) => void;
}

/** A long list of names, one of which can be ticked. */
function NameFilter({ title, name, options, chosen, onChoose }: NameFilterProps) {
  if (options.length === 0) return null;
  return (
    <Group title={title}>
      <div className="max-h-48 space-y-2.5 overflow-y-auto pr-1">
        {options.map((option) => (
          <Option
            key={option.id}
            type="checkbox"
            name={name}
            checked={chosen === option.id}
            onSelect={(checked) => onChoose(checked ? option.id : undefined)}
            count={option.count}
          >
            {option.name}
          </Option>
        ))}
      </div>
    </Group>
  );
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <fieldset>
      <legend className="mb-3 text-label font-semibold tracking-[0.55px] text-black uppercase">{title}</legend>
      <div className="space-y-2.5">{children}</div>
    </fieldset>
  );
}

interface OptionProps {
  type: "checkbox" | "radio";
  name: string;
  checked: boolean;
  onSelect: (checked: boolean) => void;
  count?: number;
  children: ReactNode;
}

function Option({ type, name, checked, onSelect, count, children }: OptionProps) {
  return (
    <label className="flex cursor-pointer items-center gap-2.5 text-meta text-foreground">
      <input
        type={type}
        name={name}
        checked={checked}
        onChange={() => onSelect(!checked)}
        // A radio fires no change event when it is already on: clicking it again clears the filter.
        onClick={type === "radio" && checked ? () => onSelect(false) : undefined}
        className={cn(
          "size-4 shrink-0 cursor-pointer appearance-none border border-subtle bg-surface checked:border-black checked:bg-black focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent",
          type === "radio" ? "rounded-full checked:shadow-[inset_0_0_0_3px_white]" : "rounded-[2px]",
        )}
      />
      <span className="min-w-0 flex-1">{children}</span>
      {count !== undefined && <span className="text-muted">{count}</span>}
    </label>
  );
}

interface PriceRangeProps {
  bounds: { min: number; max: number };
  min?: number;
  max?: number;
  onCommit: (min: number | undefined, max: number | undefined) => void;
}

const numberFormat = new Intl.NumberFormat("vi-VN");
const THUMB =
  "pointer-events-none absolute inset-x-0 top-1/2 h-4 w-full -translate-y-1/2 appearance-none bg-transparent " +
  "[&::-webkit-slider-thumb]:pointer-events-auto [&::-webkit-slider-thumb]:size-4 [&::-webkit-slider-thumb]:cursor-pointer [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-black " +
  "[&::-moz-range-thumb]:pointer-events-auto [&::-moz-range-thumb]:size-4 [&::-moz-range-thumb]:cursor-pointer [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border-0 [&::-moz-range-thumb]:bg-black";

/** Two-thumb slider plus number boxes. The filter is applied when a thumb is released or a box is left. */
function PriceRange({ bounds, min, max, onCommit }: PriceRangeProps) {
  const low = Math.floor(bounds.min / PRICE_STEP) * PRICE_STEP;
  const high = Math.max(Math.ceil(bounds.max / PRICE_STEP) * PRICE_STEP, low + PRICE_STEP);
  const clamp = (value: number) => Math.min(Math.max(value, low), high);
  const [from, setFrom] = useState(min ?? low);
  const [to, setTo] = useState(max ?? high);

  // Follow outside changes (Clear all, back button, new bounds) without remounting, which would drop focus.
  const source = [min, max, low, high].join();
  const [synced, setSynced] = useState(source);
  if (synced !== source) {
    setSynced(source);
    setFrom(min ?? low);
    setTo(max ?? high);
  }

  function commit(nextFrom = from, nextTo = to) {
    const [a, b] = nextFrom <= nextTo ? [nextFrom, nextTo] : [nextTo, nextFrom];
    setFrom(a);
    setTo(b);
    // A value at the end of the range means "no limit".
    const nextMin = a > low ? a : undefined;
    const nextMax = b < high ? b : undefined;
    if (nextMin !== min || nextMax !== max) onCommit(nextMin, nextMax);
  }

  const percent = (value: number) => ((clamp(value) - low) / (high - low)) * 100;
  const slider = { type: "range", min: low, max: high, step: PRICE_STEP, className: THUMB } as const;
  const release = { onPointerUp: () => commit(), onKeyUp: () => commit(), onBlur: () => commit() };

  return (
    <>
      <div className="relative h-4">
        <div className="absolute inset-x-0 top-1/2 h-1 -translate-y-1/2 bg-sand-strong" />
        <div
          className="absolute top-1/2 h-1 -translate-y-1/2 bg-black"
          style={{ left: `${percent(from)}%`, right: `${100 - percent(to)}%` }}
        />
        <input
          {...slider}
          {...release}
          aria-label="Minimum price"
          value={clamp(from)}
          onChange={(event) => setFrom(Math.min(Number(event.target.value), to))}
          // Keeps this thumb reachable when both sit at the right end.
          style={{ zIndex: from > (low + high) / 2 ? 2 : 1 }}
        />
        <input
          {...slider}
          {...release}
          aria-label="Maximum price"
          value={clamp(to)}
          onChange={(event) => setTo(Math.max(Number(event.target.value), from))}
          style={{ zIndex: 1 }}
        />
      </div>
      <div className="flex items-center gap-2">
        <PriceBox label="Minimum price" value={from} onChange={setFrom} onDone={() => commit()} />
        <span aria-hidden="true" className="text-muted">
          —
        </span>
        <PriceBox label="Maximum price" value={to} onChange={setTo} onDone={() => commit()} />
      </div>
    </>
  );
}

interface PriceBoxProps {
  label: string;
  value: number;
  onChange: (value: number) => void;
  onDone: () => void;
}

function PriceBox({ label, value, onChange, onDone }: PriceBoxProps) {
  return (
    <label className="flex h-9 min-w-0 flex-1 items-center gap-1 bg-surface px-2.5 text-meta shadow-input focus-within:ring-1 focus-within:ring-foreground/30">
      <span className="text-muted">₫</span>
      <input
        type="text"
        inputMode="numeric"
        aria-label={`${label} in VND`}
        value={numberFormat.format(value)}
        onChange={(event) => onChange(Number(event.target.value.replace(/\D/g, "").slice(0, 10)))}
        onBlur={onDone}
        onKeyDown={(event) => event.key === "Enter" && event.currentTarget.blur()}
        className="w-full min-w-0 bg-transparent outline-none"
      />
    </label>
  );
}
