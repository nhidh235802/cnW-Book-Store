"""Extract raw tables from Tableau's Bookshop.xlsx into structured JSON."""

from __future__ import annotations

import json
import re
import zipfile
import xml.etree.ElementTree as ET
from collections import defaultdict
from datetime import datetime, timedelta
from pathlib import Path

DATA_DIR = Path(__file__).resolve().parent
XLSX_PATH = DATA_DIR / "Bookshop.xlsx"
RAW_JSON_PATH = DATA_DIR / "bookshop_raw.json"

NS_MAIN = "http://schemas.openxmlformats.org/spreadsheetml/2006/main"
NS_REL = "http://schemas.openxmlformats.org/officeDocument/2006/relationships"
NS = {"m": NS_MAIN}


def _col_to_idx(cell_ref: str) -> int:
    match = re.match(r"([A-Z]+)", cell_ref)
    if not match:
        return 0
    idx = 0
    for ch in match.group(1):
        idx = idx * 26 + (ord(ch) - 64)
    return idx - 1


def _read_sheet(z: zipfile.ZipFile, shared_strings: list[str], target: str) -> list[dict[str, str]]:
    root = ET.fromstring(z.read(target))
    raw_rows: list[list[str]] = []
    for row in root.findall(".//m:row", NS):
        row_map: dict[int, str] = {}
        max_col = 0
        for cell in row.findall("m:c", NS):
            col_idx = _col_to_idx(cell.attrib.get("r", "A1"))
            max_col = max(max_col, col_idx)
            cell_type = cell.attrib.get("t")
            val_el = cell.find("m:v", NS)
            inline_el = cell.find("m:is", NS)
            if val_el is not None and val_el.text is not None:
                val = shared_strings[int(val_el.text)] if cell_type == "s" else val_el.text
            elif inline_el is not None:
                val = "".join(t.text or "" for t in inline_el.iter(f"{{{NS_MAIN}}}t"))
            else:
                val = ""
            row_map[col_idx] = val.strip()
        raw_rows.append([row_map.get(i, "") for i in range(max_col + 1)])

    if not raw_rows:
        return []
    headers = raw_rows[0]
    records: list[dict[str, str]] = []
    for r in raw_rows[1:]:
        if not any(r):
            continue
        padded = r + [""] * (len(headers) - len(r))
        records.append(dict(zip(headers, padded)))
    return records


def excel_serial_to_year(serial_str: str) -> int | None:
    if not serial_str:
        return None
    try:
        serial = float(serial_str)
        dt = datetime(1899, 12, 30) + timedelta(days=serial)
        return dt.year
    except ValueError:
        return None


def load_workbook(xlsx_path: Path) -> dict[str, list[dict[str, str]]]:
    with zipfile.ZipFile(xlsx_path) as z:
        shared_strings: list[str] = []
        if "xl/sharedStrings.xml" in z.namelist():
            ss_root = ET.fromstring(z.read("xl/sharedStrings.xml"))
            shared_strings = [
                "".join(t.text or "" for t in si.iter(f"{{{NS_MAIN}}}t"))
                for si in ss_root.findall("m:si", NS)
            ]

        wb_root = ET.fromstring(z.read("xl/workbook.xml"))
        rels_root = ET.fromstring(z.read("xl/_rels/workbook.xml.rels"))
        rel_map = {r.attrib["Id"]: r.attrib["Target"] for r in rels_root}

        sheets: dict[str, list[dict[str, str]]] = {}
        for sh in wb_root.findall(".//m:sheet", NS):
            name = sh.attrib["name"]
            rid = sh.attrib[f"{{{NS_REL}}}id"]
            target = "xl/" + rel_map[rid].lstrip("/")
            sheets[name] = _read_sheet(z, shared_strings, target)
        return sheets


def main() -> None:
    sheets = load_workbook(XLSX_PATH)

    info_by_book: dict[str, dict[str, str]] = {}
    for row in sheets["Info"]:
        book_id = f"{row['BookID1']}{row['BookID2']}"
        info_by_book[book_id] = row

    series_by_id = {row["SeriesID"]: row for row in sheets["Series"]}

    awards_by_title: dict[str, list[dict[str, str]]] = defaultdict(list)
    for row in sheets["Award"]:
        awards_by_title[row["Title"]].append(row)

    # Aggregate ratings per BookID
    rating_sum: dict[str, int] = defaultdict(int)
    rating_cnt: dict[str, int] = defaultdict(int)
    for row in sheets["Ratings"]:
        bid = row["BookID"]
        if bid and row["Rating"]:
            rating_sum[bid] += int(float(row["Rating"]))
            rating_cnt[bid] += 1

    # Aggregate sales count per ISBN -> BookID
    isbn_sales: dict[str, int] = defaultdict(int)
    for q in ("Sales Q1", "Sales Q2", "Sales Q3", "Sales Q4"):
        for row in sheets.get(q, []):
            isbn = row.get("ISBN", "")
            if isbn:
                isbn_sales[isbn] += 1

    # Group editions by BookID (pick primary edition: prefer Hardcover or first available)
    editions_by_book: dict[str, list[dict[str, str]]] = defaultdict(list)
    for row in sheets["Edition"]:
        editions_by_book[row["BookID"]].append(row)

    books_out: list[dict] = []
    for b in sheets["Book"]:
        bid = b["BookID"]
        inf = info_by_book.get(bid, {})
        eds = editions_by_book.get(bid, [])
        primary_ed = next((e for e in eds if e.get("Format") == "Hardcover"), eds[0] if eds else {})

        total_sold = sum(isbn_sales.get(e.get("ISBN", ""), 0) for e in eds)
        cnt = rating_cnt.get(bid, 0)
        avg = round(rating_sum[bid] / cnt, 2) if cnt > 0 else 0.0

        series_info = series_by_id.get(inf.get("SeriesID", ""), {})
        books_out.append(
            {
                "book_id": bid,
                "title": b["Title"],
                "auth_id": b["AuthID"],
                "genre": inf.get("Genre", ""),
                "series_name": series_info.get("Series Name", ""),
                "volume_number": inf.get("Volume Number", ""),
                "staff_comment": inf.get("Staff Comment", ""),
                "awards": [
                    f"{a['Award Name']} ({a['Year Won']})"
                    for a in awards_by_title.get(b["Title"], [])
                ],
                "isbn": primary_ed.get("ISBN", ""),
                "format": primary_ed.get("Format", ""),
                "pub_id": primary_ed.get("PubID", ""),
                "publish_year": excel_serial_to_year(primary_ed.get("Publication Date", "")),
                "pages": int(float(primary_ed["Pages"])) if primary_ed.get("Pages") else None,
                "price_usd": float(primary_ed["Price"]) if primary_ed.get("Price") else 15.99,
                "rating_avg": avg,
                "rating_count": cnt,
                "sold_count": total_sold,
            }
        )

    authors_out = [
        {
            "auth_id": a["AuthID"],
            "name": f"{a['First Name']} {a['Last Name']}".strip(),
            "country": a.get("Country of Residence", ""),
            "hrs_writing_per_day": a.get("Hrs Writing per Day", ""),
        }
        for a in sheets["Author"]
    ]

    publishers_out = [
        {
            "pub_id": p["PubID"],
            "name": p["Publishing House"],
            "city": p.get("City", ""),
            "country": p.get("Country", ""),
            "year_established": p.get("Year Established", ""),
        }
        for p in sheets["Publisher"]
    ]

    payload = {
        "genres": sorted({b["genre"] for b in books_out if b["genre"]}),
        "publishers": publishers_out,
        "authors": authors_out,
        "books": books_out,
    }
    RAW_JSON_PATH.write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")
    print(
        f"Extracted {len(books_out)} books, {len(authors_out)} authors, "
        f"{len(publishers_out)} publishers, {len(payload['genres'])} genres -> {RAW_JSON_PATH}"
    )


if __name__ == "__main__":
    main()
