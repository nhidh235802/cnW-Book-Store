"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { useEffect, useId, useState, type FormEvent, type KeyboardEvent } from "react";
import searchIcon from "@/assets/icons/search.svg";
import type { SuggestionsDto } from "@/lib/api/dto";
import { fetchSuggestions } from "@/lib/api/suggestions";
import { cn } from "@/lib/utils/cn";

const DEBOUNCE_MS = 300;

/** The suggestions as titled groups, each option knowing where it leads. */
function toGroups({ books, authors, publishers }: SuggestionsDto) {
  return [
    { title: "Sách", options: books.map((b) => ({ id: b.id, label: b.title, href: `/books/${b.slug}` })) },
    { title: "Tác giả", options: authors.map((a) => ({ id: a.id, label: a.name, href: `/authors/${a.id}` })) },
    {
      title: "Nhà xuất bản",
      options: publishers.map((p) => ({ id: p.id, label: p.name, href: `/books?publisherId=${p.id}` })),
    },
  ].filter((group) => group.options.length > 0);
}

export function SearchBox({ className }: { className?: string }) {
  const router = useRouter();
  const listId = useId();
  const [text, setText] = useState("");
  const [open, setOpen] = useState(false);
  const [found, setFound] = useState<SuggestionsDto>();
  const [active, setActive] = useState(-1);
  const term = text.trim();

  useEffect(() => {
    if (term.length < 2) return;
    let stale = false;
    const timer = setTimeout(() => {
      fetchSuggestions(term).then(
        (result) => {
          if (stale) return;
          setFound(result);
          setActive(-1);
        },
        // Suggestions are a convenience: pressing Enter still searches.
        () => {},
      );
    }, DEBOUNCE_MS);
    return () => {
      stale = true;
      clearTimeout(timer);
    };
  }, [term]);

  const groups = found && term.length >= 2 ? toGroups(found) : [];
  const options = groups.flatMap((group) => group.options);
  const expanded = open && options.length > 0;
  const optionId = (index: number) => `${listId}-${index}`;

  function close() {
    setOpen(false);
    setActive(-1);
  }

  function go(href: string) {
    close();
    (document.activeElement as HTMLElement | null)?.blur();
    router.push(href);
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (term) go(`/search?q=${encodeURIComponent(term)}`);
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Escape" && expanded) {
      // Otherwise the browser also empties a search field on Escape.
      event.preventDefault();
      close();
    } else if ((event.key === "ArrowDown" || event.key === "ArrowUp") && options.length > 0) {
      event.preventDefault();
      setOpen(true);
      const step = event.key === "ArrowDown" ? 1 : -1;
      setActive((current) => (current < 0 && step < 0 ? options.length - 1 : (current + step + options.length) % options.length));
    } else if (event.key === "Enter" && expanded && active >= 0) {
      event.preventDefault();
      go(options[active].href);
    }
  }

  return (
    <form role="search" onSubmit={handleSubmit} className={cn("relative", className)}>
      <input
        type="search"
        name="q"
        placeholder="Tìm sách, tác giả, nhà xuất bản..."
        aria-label="Tìm sách"
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={expanded}
        aria-controls={listId}
        aria-activedescendant={expanded && active >= 0 ? optionId(active) : undefined}
        autoComplete="off"
        value={text}
        onChange={(event) => {
          setText(event.target.value);
          setOpen(true);
          setActive(-1);
        }}
        onFocus={() => setOpen(true)}
        onBlur={close}
        onKeyDown={handleKeyDown}
        className="h-9 w-full bg-surface pr-10 pl-4 text-meta shadow-input outline-none placeholder:text-subtle focus:ring-1 focus:ring-primary/40 [&::-webkit-search-cancel-button]:hidden"
      />
      <button
        type="submit"
        aria-label="Tìm kiếm"
        className="absolute top-1/2 right-4 flex -translate-y-1/2 items-center"
      >
        <Image src={searchIcon} alt="" className="h-auto w-auto" />
      </button>

      <div
        id={listId}
        role="listbox"
        aria-label="Gợi ý tìm kiếm"
        hidden={!expanded}
        // Keeps the focus in the input, so a click lands before the list closes.
        onMouseDown={(event) => event.preventDefault()}
        className="absolute inset-x-0 top-full z-40 mt-1 max-h-96 overflow-y-auto rounded-xl border border-line bg-white py-2 text-left shadow-lg"
      >
        {expanded &&
          groups.map((group) => (
            <div key={group.title} role="group" aria-label={group.title}>
              <p aria-hidden="true" className="eyebrow px-4 pt-2 pb-1 text-[9px]">
                {group.title}
              </p>
              {group.options.map((option) => {
                const index = options.findIndex((o) => o.href === option.href);
                return (
                  <div
                    key={option.id}
                    id={optionId(index)}
                    role="option"
                    aria-selected={index === active}
                    onClick={() => go(option.href)}
                    onMouseEnter={() => setActive(index)}
                    className={cn("cursor-pointer truncate px-4 py-1.5 text-meta", index === active && "bg-cream")}
                  >
                    {option.label}
                  </div>
                );
              })}
            </div>
          ))}
      </div>
    </form>
  );
}
