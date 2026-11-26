"""Transform bookshop_raw.json + translations_vi.json into seed_bookshop.sql and seed Supabase."""

from __future__ import annotations

import argparse
import hashlib
import json
from pathlib import Path

import psycopg2
from dotenv import dotenv_values
from slugify import slugify

DATA_DIR = Path(__file__).resolve().parent
BACKEND_DIR = DATA_DIR.parent.parent
RAW_JSON_PATH = DATA_DIR / "bookshop_raw.json"
TRANS_JSON_PATH = DATA_DIR / "translations_vi.json"
SEED_SQL_PATH = DATA_DIR / "seed_bookshop.sql"


def sql_str(val: str | None) -> str:
    if val is None or val == "":
        return "NULL"
    return "'" + val.replace("'", "''") + "'"


def unique_slug(text: str, used: set[str], fallback_suffix: str) -> str:
    base = slugify(text) or fallback_suffix.lower()
    candidate = base
    if candidate in used:
        candidate = f"{base}-{fallback_suffix.lower()}"
    idx = 2
    while candidate in used:
        candidate = f"{base}-{idx}"
        idx += 1
    used.add(candidate)
    return candidate


def deterministic_int(key: str, low: int, high: int) -> int:
    digest = int(hashlib.sha256(key.encode("utf-8")).hexdigest()[:8], 16)
    return low + (digest % (high - low + 1))


def normalize_year(year: int | None) -> int | None:
    if year is None:
        return None
    return year - 170 if year > 2050 else year


def build_seed_sql() -> tuple[str, dict[str, int]]:
    raw = json.loads(RAW_JSON_PATH.read_text(encoding="utf-8"))
    trans = json.loads(TRANS_JSON_PATH.read_text(encoding="utf-8"))

    genre_map: dict[str, str] = trans["genres"]
    country_map: dict[str, str] = trans["countries"]
    format_map: dict[str, str] = trans["formats"]
    book_trans: dict[str, dict[str, str]] = trans["books"]

    lines: list[str] = [
        "-- Seed dữ liệu Bookshop Dataset (đã Việt hóa) vào Supabase",
        "-- Tự động sinh bởi backend/supabase/data/seed_supabase.py",
        "",
        "BEGIN;",
        "",
    ]

    # 1. Categories
    used_cat_slugs: set[str] = set()
    cat_slug_by_raw: dict[str, str] = {}
    lines.append("-- 1. Danh mục (categories)")
    for idx, raw_genre in enumerate(raw["genres"], start=1):
        vi_name = genre_map.get(raw_genre, raw_genre)
        c_slug = unique_slug(vi_name, used_cat_slugs, f"cat-{idx}")
        cat_slug_by_raw[raw_genre] = c_slug
        lines.append(
            f"INSERT INTO public.categories (name, slug, sort_order) "
            f"VALUES ({sql_str(vi_name)}, {sql_str(c_slug)}, {idx}) "
            f"ON CONFLICT (slug) DO NOTHING;"
        )
    lines.append("")

    # 2. Publishers
    used_pub_slugs: set[str] = set()
    pub_slug_by_id: dict[str, str] = {}
    lines.append("-- 2. Nhà xuất bản (publishers)")
    for pub in raw["publishers"]:
        p_slug = unique_slug(pub["name"], used_pub_slugs, pub["pub_id"])
        pub_slug_by_id[pub["pub_id"]] = p_slug
        lines.append(
            f"INSERT INTO public.publishers (name, slug) "
            f"VALUES ({sql_str(pub['name'])}, {sql_str(p_slug)}) "
            f"ON CONFLICT (slug) DO NOTHING;"
        )
    lines.append("")

    # 3. Authors
    used_auth_slugs: set[str] = set()
    auth_slug_by_id: dict[str, str] = {}
    lines.append("-- 3. Tác giả (authors)")
    for auth in raw["authors"]:
        a_slug = unique_slug(auth["name"], used_auth_slugs, auth["auth_id"])
        auth_slug_by_id[auth["auth_id"]] = a_slug
        country_vi = country_map.get(auth["country"], auth["country"])
        hrs = auth.get("hrs_writing_per_day", "")
        bio_parts = []
        if country_vi:
            bio_parts.append(f"Tác giả đến từ {country_vi}.")
        if hrs and hrs != "0":
            bio_parts.append(f"Dành trung bình {hrs} giờ mỗi ngày cho việc sáng tác.")
        bio = " ".join(bio_parts) if bio_parts else None
        lines.append(
            f"INSERT INTO public.authors (name, slug, bio) "
            f"VALUES ({sql_str(auth['name'])}, {sql_str(a_slug)}, {sql_str(bio)}) "
            f"ON CONFLICT (slug) DO NOTHING;"
        )
    lines.append("")

    # 4. Books + book_authors + book_categories
    used_book_slugs: set[str] = set()
    lines.append("-- 4. Sách (books) & bảng liên kết (book_authors, book_categories)")
    for book in raw["books"]:
        bid = book["book_id"]
        bt = book_trans.get(bid, {})
        vi_title = bt.get("title", book["title"])
        b_slug = unique_slug(vi_title, used_book_slugs, bid)

        desc_parts = [bt.get("description") or book.get("staff_comment") or ""]
        meta_notes: list[str] = []
        if book.get("format"):
            meta_notes.append(f"Hình thức: {format_map.get(book['format'], book['format'])}")
        if book.get("isbn"):
            meta_notes.append(f"ISBN: {book['isbn']}")
        if book.get("awards"):
            meta_notes.append(f"Giải thưởng: {', '.join(book['awards'])}")
        if meta_notes:
            desc_parts.append(" | ".join(meta_notes))
        description = "\n\n".join(p for p in desc_parts if p).strip() or None

        # Quy đổi USD -> VNĐ (tỷ giá tham chiếu sách VN ~ 12,000đ/USD, làm tròn nghìn)
        price_vnd = max(20000, round(book["price_usd"] * 12000 / 1000) * 1000)
        sale_price_sql = "NULL"
        if deterministic_int(bid + "_sale", 1, 4) == 1:
            discounted = round(price_vnd * 0.85 / 1000) * 1000
            if 0 <= discounted <= price_vnd:
                sale_price_sql = str(discounted)

        pub_slug = pub_slug_by_id.get(book.get("pub_id", ""))
        pub_expr = (
            f"(SELECT id FROM public.publishers WHERE slug = {sql_str(pub_slug)} LIMIT 1)"
            if pub_slug
            else "NULL"
        )
        pages_sql = str(book["pages"]) if book.get("pages") else "NULL"
        pub_year = normalize_year(book.get("publish_year"))
        year_sql = str(pub_year) if pub_year else "NULL"
        stock = deterministic_int(bid + "_stock", 25, 120)

        lines.append(
            "INSERT INTO public.books "
            "(title, slug, description, price, sale_price, publisher_id, page_count, publish_year, "
            "language, status, stock, rating_avg, rating_count, sold_count) "
            f"VALUES ({sql_str(vi_title)}, {sql_str(b_slug)}, {sql_str(description)}, "
            f"{price_vnd}, {sale_price_sql}, {pub_expr}, {pages_sql}, {year_sql}, "
            f"'vi', 'active', {stock}, {book['rating_avg']}, {book['rating_count']}, {book['sold_count']}) "
            "ON CONFLICT (slug) DO NOTHING;"
        )

        auth_slug = auth_slug_by_id.get(book.get("auth_id", ""))
        if auth_slug:
            lines.append(
                "INSERT INTO public.book_authors (book_id, author_id, sort_order) "
                f"SELECT b.id, a.id, 0 FROM public.books b, public.authors a "
                f"WHERE b.slug = {sql_str(b_slug)} AND a.slug = {sql_str(auth_slug)} "
                "ON CONFLICT (book_id, author_id) DO NOTHING;"
            )

        cat_slug = cat_slug_by_raw.get(book.get("genre", ""))
        if cat_slug:
            lines.append(
                "INSERT INTO public.book_categories (book_id, category_id) "
                f"SELECT b.id, c.id FROM public.books b, public.categories c "
                f"WHERE b.slug = {sql_str(b_slug)} AND c.slug = {sql_str(cat_slug)} "
                "ON CONFLICT (book_id, category_id) DO NOTHING;"
            )

    lines.extend(["", "COMMIT;", ""])
    sql_text = "\n".join(lines)
    SEED_SQL_PATH.write_text(sql_text, encoding="utf-8")

    counts = {
        "categories": len(raw["genres"]),
        "publishers": len(raw["publishers"]),
        "authors": len(raw["authors"]),
        "books": len(raw["books"]),
    }
    return sql_text, counts


def run_seed(sql_text: str) -> None:
    env = dotenv_values(BACKEND_DIR / ".env")
    dsn = env.get("DIRECT_URL") or env.get("DATABASE_URL")
    if not dsn:
        raise RuntimeError("Không tìm thấy DIRECT_URL hoặc DATABASE_URL trong backend/.env")

    with psycopg2.connect(dsn) as conn:
        with conn.cursor() as cur:
            cur.execute(sql_text)
            for table in ("categories", "publishers", "authors", "books", "book_authors", "book_categories"):
                cur.execute(f"SELECT count(*) FROM public.{table};")
                cnt = cur.fetchone()[0]
                print(f"  public.{table}: {cnt} rows")


def main() -> None:
    parser = argparse.ArgumentParser(description="Sinh seed_bookshop.sql và đẩy vào Supabase.")
    parser.add_argument("--sql-only", action="store_true", help="Chỉ tạo file SQL, không kết nối DB.")
    args = parser.parse_args()

    sql_text, counts = build_seed_sql()
    print(f"Generated {SEED_SQL_PATH} ({counts})")
    if not args.sql_only:
        print("Seeding Supabase database...")
        run_seed(sql_text)
        print("Done!")


if __name__ == "__main__":
    main()
