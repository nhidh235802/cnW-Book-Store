"""Generate clean .webp book covers, upload to Supabase Storage ('books' bucket), and update cover_url."""

from __future__ import annotations

import argparse
import hashlib
import io
from pathlib import Path

import psycopg2
import requests
from dotenv import dotenv_values
from PIL import Image, ImageDraw, ImageFont

DATA_DIR = Path(__file__).resolve().parent
BACKEND_DIR = DATA_DIR.parent.parent
COVERS_DIR = DATA_DIR / "covers"

FONT_BOLD = "C:/Windows/Fonts/segoeuib.ttf"
FONT_SEMIBOLD = "C:/Windows/Fonts/segoeuisl.ttf"
FONT_REGULAR = "C:/Windows/Fonts/segoeui.ttf"
FONT_ITALIC = "C:/Windows/Fonts/segoeuii.ttf"

# (top_bg, bottom_bg, accent, text_color)
GENRE_PALETTES: dict[str, tuple[tuple[int, int, int], tuple[int, int, int], tuple[int, int, int], tuple[int, int, int]]] = {
    "Sách thiếu nhi": ((255, 190, 92), (245, 124, 72), (255, 245, 220), (48, 28, 16)),
    "Tiểu thuyết": ((34, 56, 84), (20, 34, 54), (218, 175, 98), (248, 246, 240)),
    "Hồi ký & Tự truyện": ((76, 62, 54), (44, 35, 30), (222, 184, 135), (250, 245, 238)),
    "Trinh thám & Bí ẩn": ((24, 28, 36), (48, 22, 28), (215, 68, 68), (242, 242, 245)),
    "Phi hư cấu & Kỹ năng": ((28, 88, 92), (18, 56, 62), (168, 228, 214), (245, 250, 250)),
    "Lãng mạn": ((156, 56, 82), (98, 32, 54), (252, 208, 218), (255, 248, 250)),
    "Khoa học viễn tưởng & Kỳ ảo": ((42, 26, 78), (18, 14, 42), (132, 210, 255), (242, 246, 255)),
    "Văn học tuổi mới lớn": ((44, 104, 142), (26, 62, 96), (255, 214, 112), (248, 252, 255)),
}
DEFAULT_PALETTE = ((45, 60, 82), (25, 34, 48), (210, 175, 110), (248, 248, 250))


def _lerp_color(c1: tuple[int, int, int], c2: tuple[int, int, int], t: float) -> tuple[int, int, int]:
    return (
        int(c1[0] + (c2[0] - c1[0]) * t),
        int(c1[1] + (c2[1] - c1[1]) * t),
        int(c1[2] + (c2[2] - c1[2]) * t),
    )


def _wrap_text(draw: ImageDraw.ImageDraw, text: str, font: ImageFont.FreeTypeFont, max_width: int) -> list[str]:
    words = text.split()
    lines: list[str] = []
    current = ""
    for word in words:
        test = f"{current} {word}".strip()
        bbox = draw.textbbox((0, 0), test, font=font)
        if bbox[2] - bbox[0] <= max_width:
            current = test
        else:
            if current:
                lines.append(current)
            current = word
    if current:
        lines.append(current)
    return lines


def render_cover(title: str, author: str, category: str, book_id: str) -> bytes:
    w, h = 600, 900
    c_top, c_bot, accent, txt_color = GENRE_PALETTES.get(category, DEFAULT_PALETTE)

    # Slight deterministic tint variation per book so same-genre books still look distinct
    seed = int(hashlib.md5(book_id.encode("utf-8")).hexdigest()[:4], 16)
    shift = (seed % 21) - 10
    c_top = tuple(max(0, min(255, v + shift)) for v in c_top)
    c_bot = tuple(max(0, min(255, v - shift // 2)) for v in c_bot)

    img = Image.new("RGB", (w, h), c_top)
    draw = ImageDraw.Draw(img)

    # Vertical gradient
    for y in range(h):
        color = _lerp_color(c_top, c_bot, y / (h - 1))
        draw.line([(0, y), (w, y)], fill=color)

    # Subtle book spine shadow on left
    for x in range(26):
        alpha = 1 - (x / 26)
        spine_c = _lerp_color(c_top, (0, 0, 0), 0.25 * alpha)
        draw.line([(x, 0), (x, h)], fill=spine_c)

    # Decorative outer frame & geometric accent
    margin = 44
    draw.rectangle([margin + 10, margin, w - margin, h - margin], outline=accent, width=2)
    cx, cy = w // 2 + 6, 560
    r = 110 + (seed % 25)
    draw.ellipse([cx - r, cy - r, cx + r, cy + r], outline=accent, width=2)
    draw.ellipse([cx - r + 18, cy - r + 18, cx + r - 18, cy + r - 18], outline=accent, width=1)

    # Category label at top
    font_cat = ImageFont.truetype(FONT_SEMIBOLD, 22)
    cat_text = (category or "SÁCH HAY").upper()
    cat_bbox = draw.textbbox((0, 0), cat_text, font=font_cat)
    cat_w = cat_bbox[2] - cat_bbox[0]
    draw.text(((w - cat_w) // 2 + 5, 86), cat_text, font=font_cat, fill=accent)
    draw.line([(w // 2 - 60, 124), (w // 2 + 70, 124)], fill=accent, width=2)

    # Title (auto-fit font size)
    max_text_w = w - 140
    title_font_size = 50
    lines: list[str] = []
    font_title = ImageFont.truetype(FONT_BOLD, title_font_size)
    while title_font_size >= 30:
        font_title = ImageFont.truetype(FONT_BOLD, title_font_size)
        lines = _wrap_text(draw, title, font_title, max_text_w)
        if len(lines) <= 5:
            break
        title_font_size -= 4

    line_h = int(title_font_size * 1.25)
    total_h = len(lines) * line_h
    start_y = max(165, 290 - total_h // 2)
    for i, line in enumerate(lines):
        lb = draw.textbbox((0, 0), line, font=font_title)
        lw = lb[2] - lb[0]
        draw.text(((w - lw) // 2 + 5, start_y + i * line_h), line, font=font_title, fill=txt_color)

    # Author name at bottom
    font_author = ImageFont.truetype(FONT_ITALIC, 26)
    author_text = author or "Nhiều tác giả"
    ab = draw.textbbox((0, 0), author_text, font=font_author)
    aw = ab[2] - ab[0]
    draw.text(((w - aw) // 2 + 5, h - 130), author_text, font=font_author, fill=txt_color)

    font_brand = ImageFont.truetype(FONT_REGULAR, 17)
    brand = "CNW BOOK STORE"
    bb = draw.textbbox((0, 0), brand, font=font_brand)
    draw.text(((w - (bb[2] - bb[0])) // 2 + 5, h - 85), brand, font=font_brand, fill=accent)

    buf = io.BytesIO()
    img.save(buf, format="WEBP", quality=88)
    return buf.getvalue()


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--force", action="store_true", help="Tạo lại ảnh cho cả sách đã có cover_url.")
    args = parser.parse_args()

    env = dotenv_values(BACKEND_DIR / ".env")
    dsn = env.get("DIRECT_URL") or env.get("DATABASE_URL")
    supabase_url = (env.get("SUPABASE_URL") or "").rstrip("/")
    service_key = env.get("SUPABASE_SERVICE_ROLE_KEY") or ""
    if not dsn or not supabase_url or not service_key:
        raise RuntimeError("Thiếu DIRECT_URL / SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY trong backend/.env")

    COVERS_DIR.mkdir(parents=True, exist_ok=True)
    session = requests.Session()
    headers = {
        "Authorization": f"Bearer {service_key}",
        "apikey": service_key,
        "Content-Type": "image/webp",
        "x-upsert": "true",
    }

    with psycopg2.connect(dsn) as conn:
        with conn.cursor() as cur:
            where_clause = "" if args.force else "WHERE b.cover_url IS NULL"
            cur.execute(
                f"""
                SELECT b.id::text, b.title, b.slug,
                       COALESCE(string_agg(DISTINCT a.name, ', '), '') AS author_name,
                       COALESCE(min(c.name), 'Tiểu thuyết') AS category_name
                  FROM public.books b
                  LEFT JOIN public.book_authors ba ON ba.book_id = b.id
                  LEFT JOIN public.authors a ON a.id = ba.author_id
                  LEFT JOIN public.book_categories bc ON bc.book_id = b.id
                  LEFT JOIN public.categories c ON c.id = bc.category_id
                 {where_clause}
                 GROUP BY b.id, b.title, b.slug
                 ORDER BY b.created_at, b.title;
                """
            )
            rows = cur.fetchall()
            print(f"Found {len(rows)} books needing covers...")

            updated = 0
            for book_id, title, slug, author_name, category_name in rows:
                short_id = book_id.split("-")[0]
                object_path = f"covers/{slug}-{short_id}.webp"
                webp_bytes = render_cover(title, author_name, category_name, book_id)

                # Save local copy for reference
                (COVERS_DIR / f"{slug}-{short_id}.webp").write_bytes(webp_bytes)

                # Upload to Supabase Storage bucket 'books'
                upload_url = f"{supabase_url}/storage/v1/object/books/{object_path}"
                resp = session.post(upload_url, headers=headers, data=webp_bytes, timeout=20)
                if not resp.ok:
                    raise RuntimeError(f"Upload failed for {object_path}: {resp.status_code} {resp.text}")

                public_url = f"{supabase_url}/storage/v1/object/public/books/{object_path}"
                cur.execute(
                    "UPDATE public.books SET cover_url = %s WHERE id = %s::uuid;",
                    (public_url, book_id),
                )
                updated += 1
                if updated % 15 == 0 or updated == len(rows):
                    print(f"  Uploaded & updated {updated}/{len(rows)}")

        conn.commit()
    print(f"Completed! Updated {updated} book covers.")


if __name__ == "__main__":
    main()
