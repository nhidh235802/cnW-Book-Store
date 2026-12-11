"""Generate clean .webp book covers, upload to Supabase Storage ('books' bucket), and update cover_url."""

from __future__ import annotations

import argparse
import hashlib
import io
import math
import random
from pathlib import Path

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


SS = 2  # vẽ ở độ phân giải gấp đôi rồi thu nhỏ để nét mịn (khử răng cưa)
W, H = 600, 900

Color = tuple[int, int, int]


def _lerp_color(c1: Color, c2: Color, t: float) -> Color:
    return (
        int(c1[0] + (c2[0] - c1[0]) * t),
        int(c1[1] + (c2[1] - c1[1]) * t),
        int(c1[2] + (c2[2] - c1[2]) * t),
    )


def _shift(c: Color, amount: int) -> Color:
    return tuple(max(0, min(255, v + amount)) for v in c)  # type: ignore[return-value]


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


class Pen:
    """Vẽ hình bán trong suốt theo toạ độ thiết kế (600x900); tự nhân SS và gộp vào ảnh nền."""

    def __init__(self, img: Image.Image):
        self.img = img
        self.layer = Image.new("RGBA", img.size, (0, 0, 0, 0))
        self.d = ImageDraw.Draw(self.layer)

    @staticmethod
    def _s(v: float) -> int:
        return int(round(v * SS))

    def _box(self, box: tuple[float, float, float, float]) -> list[int]:
        return [self._s(v) for v in box]

    @staticmethod
    def _c(color: Color, alpha: int) -> tuple[int, int, int, int]:
        return (*color, alpha)

    def ellipse(self, box, fill: Color | None = None, alpha: int = 255, outline: Color | None = None, width: float = 0):
        self.d.ellipse(
            self._box(box),
            fill=self._c(fill, alpha) if fill else None,
            outline=self._c(outline, alpha) if outline else None,
            width=max(1, self._s(width)) if outline else 0,
        )

    def rect(self, box, fill: Color, alpha: int = 255, radius: float = 0, corners=None):
        if radius:
            self.d.rounded_rectangle(self._box(box), radius=self._s(radius), fill=self._c(fill, alpha), corners=corners)
        else:
            self.d.rectangle(self._box(box), fill=self._c(fill, alpha))

    def polygon(self, points, fill: Color, alpha: int = 255):
        self.d.polygon([(self._s(x), self._s(y)) for x, y in points], fill=self._c(fill, alpha))

    def line(self, points, fill: Color, alpha: int = 255, width: float = 2):
        self.d.line([(self._s(x), self._s(y)) for x, y in points], fill=self._c(fill, alpha), width=max(1, self._s(width)))

    def arc(self, box, start: float, end: float, fill: Color, alpha: int = 255, width: float = 2):
        self.d.arc(self._box(box), start, end, fill=self._c(fill, alpha), width=max(1, self._s(width)))

    def commit(self):
        self.img.alpha_composite(self.layer)
        self.layer = Image.new("RGBA", self.img.size, (0, 0, 0, 0))
        self.d = ImageDraw.Draw(self.layer)


Box = tuple[float, float, float, float]


class Palette:
    def __init__(self, top: Color, bot: Color, accent: Color, text: Color):
        self.top, self.bot, self.accent, self.text = top, bot, accent, text
        self.dark = _lerp_color(bot, (0, 0, 0), 0.35)
        self.light = _lerp_color(top, (255, 255, 255), 0.35)
        self.mid = _lerp_color(top, bot, 0.5)


# (top_bg, bottom_bg, accent, text_color)
GENRE_PALETTES: dict[str, Palette] = {
    "Sách thiếu nhi": Palette((255, 196, 100), (240, 120, 76), (255, 246, 222), (52, 30, 18)),
    "Tiểu thuyết": Palette((38, 62, 92), (18, 30, 48), (222, 180, 104), (248, 246, 240)),
    "Hồi ký & Tự truyện": Palette((96, 78, 66), (46, 36, 30), (232, 196, 146), (252, 247, 240)),
    "Trinh thám & Bí ẩn": Palette((26, 30, 40), (52, 22, 30), (224, 72, 72), (244, 244, 247)),
    "Phi hư cấu & Kỹ năng": Palette((30, 98, 104), (16, 54, 60), (172, 232, 218), (246, 251, 251)),
    "Lãng mạn": Palette((168, 62, 90), (92, 30, 52), (254, 212, 222), (255, 249, 251)),
    "Khoa học viễn tưởng & Kỳ ảo": Palette((46, 30, 88), (14, 12, 40), (134, 212, 255), (242, 246, 255)),
    "Văn học tuổi mới lớn": Palette((46, 110, 150), (24, 58, 92), (255, 216, 114), (248, 252, 255)),
    "Công nghệ thông tin": Palette((22, 74, 118), (10, 30, 56), (110, 224, 244), (242, 250, 255)),
    "Địa lý & Du lịch": Palette((38, 122, 140), (16, 66, 82), (255, 208, 128), (248, 252, 252)),
    "Giáo dục": Palette((52, 104, 78), (26, 58, 46), (246, 220, 130), (248, 250, 244)),
    "Khoa học": Palette((24, 66, 96), (8, 24, 44), (150, 236, 200), (242, 250, 248)),
    "Kiến thức tổng hợp": Palette((86, 76, 142), (46, 40, 86), (255, 200, 120), (250, 248, 255)),
    "Kinh tế": Palette((30, 72, 62), (12, 38, 34), (222, 192, 112), (248, 248, 240)),
    "Lịch sử": Palette((112, 72, 44), (58, 34, 22), (232, 200, 140), (252, 246, 234)),
    "Marketing": Palette((190, 78, 52), (112, 36, 34), (255, 222, 160), (255, 248, 242)),
    "Nấu ăn": Palette((178, 92, 40), (108, 46, 22), (255, 226, 164), (255, 250, 240)),
    "Nghệ thuật": Palette((126, 52, 112), (66, 26, 70), (255, 196, 128), (255, 247, 252)),
    "Ngoại ngữ": Palette((40, 90, 160), (22, 44, 96), (255, 214, 96), (246, 250, 255)),
    "Pháp luật": Palette((84, 30, 38), (42, 14, 22), (218, 180, 106), (250, 244, 238)),
    "Phát triển bản thân": Palette((34, 112, 96), (18, 64, 60), (250, 222, 136), (246, 252, 248)),
    "Quản trị & Lãnh đạo": Palette((54, 62, 78), (24, 28, 40), (232, 176, 92), (248, 248, 250)),
    "Sức khỏe": Palette((70, 138, 96), (32, 82, 62), (226, 244, 176), (248, 253, 246)),
    "Tài chính & Đầu tư": Palette((18, 58, 82), (8, 28, 44), (132, 220, 150), (244, 250, 248)),
    "Tâm lý học": Palette((92, 70, 128), (44, 32, 74), (240, 188, 212), (250, 246, 255)),
    "Thể thao": Palette((200, 62, 44), (96, 24, 36), (255, 230, 110), (255, 248, 244)),
    "Thơ ca": Palette((116, 108, 140), (58, 54, 84), (246, 214, 190), (252, 248, 248)),
    "Tôn giáo & Triết học": Palette((98, 84, 58), (46, 40, 30), (236, 208, 140), (250, 246, 236)),
    "Truyện tranh": Palette((255, 188, 76), (236, 100, 90), (255, 248, 225), (54, 28, 20)),
}
DEFAULT_PALETTE = Palette((45, 60, 82), (25, 34, 48), (210, 175, 110), (248, 248, 250))


# ----------------------------- họa tiết theo thể loại -----------------------------
# Mỗi hàm vẽ trong `box` (x0, y0, x1, y1), bám sát màu của bảng màu và dùng `rng` để mỗi cuốn một khác.


def motif_children(p: Pen, box: Box, pal: Palette, rng: random.Random):
    x0, y0, x1, y1 = box
    w, h = x1 - x0, y1 - y0
    sx = x0 + w * rng.uniform(0.3, 0.7)
    sy = y0 + h * rng.uniform(0.28, 0.42)
    r = w * rng.uniform(0.17, 0.23)
    for k, a in ((2.1, 38), (1.6, 60), (1.25, 90)):
        p.ellipse((sx - r * k, sy - r * k, sx + r * k, sy + r * k), fill=pal.accent, alpha=a)
    p.ellipse((sx - r, sy - r, sx + r, sy + r), fill=pal.accent)
    for _ in range(3):  # mây
        cx, cy = x0 + w * rng.uniform(0.1, 0.9), y0 + h * rng.uniform(0.08, 0.5)
        s = rng.uniform(26, 44)
        for dx, dy, k in ((-1.1, 0.2, 0.8), (0, 0, 1.1), (1.2, 0.25, 0.85)):
            p.ellipse((cx + dx * s - s * k, cy + dy * s - s * k, cx + dx * s + s * k, cy + dy * s + s * k), fill=(255, 255, 255), alpha=215)
    colors = (_shift(pal.bot, 16), _shift(pal.bot, -8), pal.dark)
    for i, col in enumerate(colors):  # ba lớp đồi
        hy = y0 + h * (0.62 + i * 0.14)
        for _ in range(2):
            cx = x0 + w * rng.uniform(0.0, 1.0)
            rw = w * rng.uniform(0.45, 0.8)
            p.ellipse((cx - rw, hy, cx + rw, hy + h), fill=col)
    for _ in range(14):  # sao nhỏ
        sx2, sy2 = x0 + w * rng.random(), y0 + h * rng.uniform(0.02, 0.55)
        q = rng.uniform(2, 4.5)
        p.ellipse((sx2 - q, sy2 - q, sx2 + q, sy2 + q), fill=(255, 255, 255), alpha=170)
    p.commit()


def motif_novel(p: Pen, box: Box, pal: Palette, rng: random.Random):
    x0, y0, x1, y1 = box
    cx = (x0 + x1) / 2 + rng.uniform(-30, 30)
    base = y1
    top = y0 + (y1 - y0) * rng.uniform(0.12, 0.25)
    wd = (x1 - x0) * rng.uniform(0.58, 0.72)
    for i in range(6):  # các vòm cửa lồng nhau
        k = 1 - i * 0.15
        aw = wd * k
        a_top = top + i * 34
        rad = max(1.0, min(aw / 2 - 1, (base - a_top) / 2 - 1))  # trừ 1 để làm tròn số nguyên không vượt quá nửa cạnh
        p.rect((cx - aw / 2, a_top, cx + aw / 2, base), fill=pal.accent, alpha=18 + i * 10, radius=rad, corners=(True, True, False, False))
        p.d.rounded_rectangle(
            [p._s(cx - aw / 2), p._s(a_top), p._s(cx + aw / 2), p._s(base)],
            radius=p._s(rad),
            outline=(*pal.accent, 150),
            width=p._s(1.6),
            corners=(True, True, False, False),
        )
    mx, my = cx + rng.uniform(-60, 60), top - 26
    p.ellipse((mx - 34, my - 34, mx + 34, my + 34), fill=pal.accent, alpha=235)
    p.ellipse((mx - 14, my - 38, mx + 54, my + 30), fill=pal.top, alpha=255)  # lưỡi liềm
    for _ in range(26):
        sx, sy = x0 + (x1 - x0) * rng.random(), y0 + (y1 - y0) * rng.uniform(0, 0.55)
        q = rng.uniform(1.2, 2.6)
        p.ellipse((sx - q, sy - q, sx + q, sy + q), fill=pal.accent, alpha=190)
    p.commit()


def motif_memoir(p: Pen, box: Box, pal: Palette, rng: random.Random):
    x0, y0, x1, y1 = box
    w, h = x1 - x0, y1 - y0
    hz = y0 + h * rng.uniform(0.52, 0.62)
    sx = x0 + w * rng.uniform(0.3, 0.7)
    r = w * rng.uniform(0.16, 0.22)
    for k, a in ((1.9, 36), (1.45, 70)):
        p.ellipse((sx - r * k, hz - r * k, sx + r * k, hz + r * k), fill=pal.accent, alpha=a)
    p.ellipse((sx - r, hz - r, sx + r, hz + r), fill=pal.accent)
    for i, col in enumerate((_shift(pal.top, 10), _shift(pal.bot, 6), pal.dark)):  # núi
        pts = [(x0, hz + 2)]
        x = x0
        while x < x1:
            x += rng.uniform(60, 120)
            pts.append((min(x, x1), hz - rng.uniform(20, 120) * (1 - i * 0.3)))
        pts += [(x1, hz + 2)]
        p.polygon(pts + [(x1, hz + 2), (x0, hz + 2)], fill=col, alpha=255 - i * 20)
    p.rect((x0, hz, x1, y1), fill=pal.dark, alpha=190)  # mặt nước
    gap = 7.0
    y = hz + 6
    while y < y1:
        lw = w * rng.uniform(0.12, 0.5) * (1 - (y - hz) / (h * 1.2))
        lx = sx + rng.uniform(-40, 40) - lw / 2
        p.line([(lx, y), (lx + lw, y)], fill=pal.accent, alpha=170, width=2)
        gap *= 1.18
        y += gap
    p.commit()


def motif_mystery(p: Pen, box: Box, pal: Palette, rng: random.Random):
    x0, y0, x1, y1 = box
    w, h = x1 - x0, y1 - y0
    mx, my, r = x0 + w * rng.uniform(0.35, 0.7), y0 + h * rng.uniform(0.3, 0.42), w * rng.uniform(0.15, 0.2)
    for k, a in ((2.4, 22), (1.8, 36), (1.3, 60)):
        p.ellipse((mx - r * k, my - r * k, mx + r * k, my + r * k), fill=pal.accent, alpha=a)
    p.ellipse((mx - r, my - r, mx + r, my + r), fill=_lerp_color(pal.text, pal.accent, 0.1), alpha=240)
    for _ in range(26):  # mưa
        rx, ry = x0 + w * rng.random(), y0 + h * rng.random() * 0.8
        p.line([(rx, ry), (rx - 10, ry + 30)], fill=(255, 255, 255), alpha=34, width=1.6)
    x = x0 - 10
    while x < x1:  # đường chân trời thành phố
        bw = rng.uniform(34, 70)
        bh = h * rng.uniform(0.18, 0.52)
        p.rect((x, y1 - bh, x + bw, y1), fill=(10, 12, 18), alpha=255)
        for wy in range(int(y1 - bh + 12), int(y1 - 10), 20):
            for wx in range(int(x + 8), int(x + bw - 10), 14):
                if rng.random() < 0.22:
                    p.rect((wx, wy, wx + 7, wy + 9), fill=(255, 214, 110), alpha=230)
        x += bw + rng.uniform(-6, 4)
    p.rect((x0, y1 - 8, x1, y1), fill=pal.accent)
    p.commit()


def motif_nonfiction(p: Pen, box: Box, pal: Palette, rng: random.Random):
    x0, y0, x1, y1 = box
    w, h = x1 - x0, y1 - y0
    for gx in range(int(x0 + 20), int(x1), 36):  # lưới chấm
        for gy in range(int(y0 + 24), int(y1), 36):
            p.ellipse((gx - 2, gy - 2, gx + 2, gy + 2), fill=pal.accent, alpha=70)
    n = 6
    bw = w * 0.1
    gap = (w - 2 * 46 - n * bw) / (n - 1)
    pts = []
    for i in range(n):
        height = h * (0.18 + 0.1 * i + rng.uniform(-0.04, 0.06))
        bx = x0 + 46 + i * (bw + gap)
        p.rect((bx, y1 - height, bx + bw, y1), fill=pal.accent, alpha=70 + i * 24, radius=bw / 2, corners=(True, True, False, False))
        pts.append((bx + bw / 2, y1 - height - 28 - rng.uniform(0, 26)))
    p.line(pts, fill=pal.accent, alpha=230, width=3)
    for qx, qy in pts:
        p.ellipse((qx - 8, qy - 8, qx + 8, qy + 8), fill=pal.top)
        p.ellipse((qx - 8, qy - 8, qx + 8, qy + 8), outline=pal.accent, width=3)
    p.commit()


def _heart(cx: float, cy: float, size: float) -> list[tuple[float, float]]:
    pts = []
    for i in range(0, 361, 4):
        t = math.radians(i)
        x = 16 * math.sin(t) ** 3
        y = 13 * math.cos(t) - 5 * math.cos(2 * t) - 2 * math.cos(3 * t) - math.cos(4 * t)
        pts.append((cx + x * size, cy - y * size))
    return pts


def motif_romance(p: Pen, box: Box, pal: Palette, rng: random.Random):
    x0, y0, x1, y1 = box
    w, h = x1 - x0, y1 - y0
    for _ in range(9):  # các vòng tròn mờ chồng nhau
        cx, cy = x0 + w * rng.uniform(0.05, 0.95), y0 + h * rng.uniform(0.1, 0.95)
        r = w * rng.uniform(0.12, 0.3)
        p.ellipse((cx - r, cy - r, cx + r, cy + r), fill=pal.accent, alpha=rng.randint(22, 46))
    hx, hy = x0 + w * 0.5, y0 + h * rng.uniform(0.42, 0.52)
    size = w * 0.019
    p.polygon(_heart(hx + 10, hy + 14, size * 1.06), fill=pal.dark, alpha=90)
    p.polygon(_heart(hx, hy, size * 1.06), fill=pal.accent, alpha=255)
    p.polygon(_heart(hx, hy, size * 0.78), fill=_lerp_color(pal.top, pal.bot, 0.25), alpha=255)
    for _ in range(12):  # cánh hoa / trái tim nhỏ
        px, py = x0 + w * rng.random(), y0 + h * rng.random()
        p.polygon(_heart(px, py, rng.uniform(1.0, 2.4)), fill=pal.accent, alpha=rng.randint(80, 190))
    p.commit()


def motif_scifi(p: Pen, box: Box, pal: Palette, rng: random.Random):
    x0, y0, x1, y1 = box
    w, h = x1 - x0, y1 - y0
    for _ in range(90):
        sx, sy = x0 + w * rng.random(), y0 + h * rng.random()
        q = rng.choice((0.8, 1.1, 1.5, 2.2))
        p.ellipse((sx - q, sy - q, sx + q, sy + q), fill=(255, 255, 255), alpha=rng.randint(90, 240))
    cx, cy, r = x0 + w * rng.uniform(0.38, 0.62), y0 + h * rng.uniform(0.42, 0.56), w * rng.uniform(0.2, 0.26)
    for k, a in ((1.7, 20), (1.35, 36)):
        p.ellipse((cx - r * k, cy - r * k, cx + r * k, cy + r * k), fill=pal.accent, alpha=a)
    base, hi = _shift(pal.accent, -80), pal.accent
    steps = 22
    for i in range(steps):  # hành tinh có sáng tối
        t = i / (steps - 1)
        rr = r * (1 - t * 0.7)
        ox, oy = -r * 0.22 * t, -r * 0.22 * t
        p.ellipse((cx + ox - rr, cy + oy - rr, cx + ox + rr, cy + oy + rr), fill=_lerp_color(base, hi, t))
    p.commit()
    ring = Image.new("RGBA", p.img.size, (0, 0, 0, 0))
    rd = ImageDraw.Draw(ring)
    rw, rh = r * 2.3, r * 0.55
    for k, a, wd in ((1.0, 235, 7), (0.86, 150, 4)):
        box_r = [p._s(cx - rw * k), p._s(cy - rh * k), p._s(cx + rw * k), p._s(cy + rh * k)]
        rd.ellipse(box_r, outline=(*pal.text, a), width=p._s(wd))
    ring = ring.rotate(rng.uniform(-24, -10), center=(p._s(cx), p._s(cy)), resample=Image.BICUBIC)
    p.img.alpha_composite(ring)
    q = Pen(p.img)  # che nửa trước của hành tinh phía sau vành đai không cần: giữ đơn giản
    ox, oy = cx + r * 1.6, cy - r * 1.15  # mặt trăng nhỏ
    q.ellipse((ox - 16, oy - 16, ox + 16, oy + 16), fill=pal.accent, alpha=235)
    q.commit()


def motif_ya(p: Pen, box: Box, pal: Palette, rng: random.Random):
    x0, y0, x1, y1 = box
    w, h = x1 - x0, y1 - y0
    cx, cy = x0 + w * rng.uniform(0.3, 0.7), y0 + h * rng.uniform(0.45, 0.6)
    n = 18
    start = rng.uniform(0, 360)
    R = max(w, h) * 1.3
    for i in range(0, n, 2):  # tia nắng
        a1 = math.radians(start + i * 360 / n)
        a2 = math.radians(start + (i + 1) * 360 / n)
        p.polygon([(cx, cy), (cx + R * math.cos(a1), cy + R * math.sin(a1)), (cx + R * math.cos(a2), cy + R * math.sin(a2))], fill=pal.accent, alpha=30)
    r = w * 0.2
    p.ellipse((cx - r, cy - r, cx + r, cy + r), fill=pal.accent)
    p.ellipse((cx - r * 0.55, cy - r * 0.55, cx + r * 0.55, cy + r * 0.55), fill=pal.top)
    for _ in range(5):  # hình khối táo bạo
        sx, sy = x0 + w * rng.random(), y0 + h * rng.random()
        s = rng.uniform(22, 54)
        kind = rng.choice(("c", "t", "r"))
        col = rng.choice((pal.accent, pal.light, _shift(pal.bot, 30)))
        if kind == "c":
            p.ellipse((sx - s / 2, sy - s / 2, sx + s / 2, sy + s / 2), fill=col, alpha=200)
        elif kind == "t":
            p.polygon([(sx, sy - s / 2), (sx + s / 2, sy + s / 2), (sx - s / 2, sy + s / 2)], fill=col, alpha=200)
        else:
            p.rect((sx - s / 2, sy - s / 2, sx + s / 2, sy + s / 2), fill=col, alpha=200, radius=4)
    pts = []
    zx = x0
    toggle = 0
    while zx <= x1 + 24:  # đường zigzag
        pts.append((zx, y1 - 40 - (18 if toggle else 0)))
        zx += 24
        toggle ^= 1
    p.line(pts, fill=pal.accent, alpha=230, width=4)
    p.commit()


MOTIFS = {
    "Sách thiếu nhi": motif_children,
    "Tiểu thuyết": motif_novel,
    "Hồi ký & Tự truyện": motif_memoir,
    "Trinh thám & Bí ẩn": motif_mystery,
    "Phi hư cấu & Kỹ năng": motif_nonfiction,
    "Lãng mạn": motif_romance,
    "Khoa học viễn tưởng & Kỳ ảo": motif_scifi,
    "Văn học tuổi mới lớn": motif_ya,
    "Công nghệ thông tin": motif_nonfiction,
    "Địa lý & Du lịch": motif_memoir,
    "Giáo dục": motif_ya,
    "Khoa học": motif_scifi,
    "Kiến thức tổng hợp": motif_ya,
    "Kinh tế": motif_nonfiction,
    "Lịch sử": motif_novel,
    "Marketing": motif_ya,
    "Nấu ăn": motif_ya,
    "Nghệ thuật": motif_ya,
    "Ngoại ngữ": motif_ya,
    "Pháp luật": motif_novel,
    "Phát triển bản thân": motif_nonfiction,
    "Quản trị & Lãnh đạo": motif_nonfiction,
    "Sức khỏe": motif_memoir,
    "Tài chính & Đầu tư": motif_nonfiction,
    "Tâm lý học": motif_novel,
    "Thể thao": motif_ya,
    "Thơ ca": motif_memoir,
    "Tôn giáo & Triết học": motif_novel,
    "Truyện tranh": motif_children,
}


# ----------------------------------- bố cục -----------------------------------


def _fit_title(draw: ImageDraw.ImageDraw, title: str, max_w: int, max_h: int) -> tuple[ImageFont.FreeTypeFont, list[str], int]:
    size = 54
    while True:
        font = ImageFont.truetype(FONT_BOLD, size * SS)
        lines = _wrap_text(draw, title, font, max_w * SS)
        line_h = int(size * 1.22)
        if (len(lines) * line_h <= max_h and len(lines) <= 5) or size <= 28:
            return font, lines, line_h
        size -= 2


def _center_text(draw: ImageDraw.ImageDraw, text: str, font: ImageFont.FreeTypeFont, y: float, fill, spacing: float = 0, cx: float = W / 2):
    if spacing:
        widths = [draw.textlength(ch, font=font) for ch in text]
        total = sum(widths) + spacing * SS * (len(text) - 1)
        x = cx * SS - total / 2
        for ch, cw in zip(text, widths):
            draw.text((x, y * SS), ch, font=font, fill=fill)
            x += cw + spacing * SS
        return
    bb = draw.textbbox((0, 0), text, font=font)
    draw.text((cx * SS - (bb[2] - bb[0]) / 2 - bb[0], y * SS), text, font=font, fill=fill)


def render_cover(title: str, author: str, category: str, book_id: str) -> bytes:
    pal = GENRE_PALETTES.get(category, DEFAULT_PALETTE)
    digest = int(hashlib.md5(book_id.encode("utf-8")).hexdigest(), 16)
    rng = random.Random(digest)
    layout_top = digest % 2 == 0  # chẵn: họa tiết ở trên, tiêu đề dưới; lẻ: ngược lại

    # Nhích nhẹ sắc độ để các sách cùng thể loại không giống hệt nhau
    tint = rng.randint(-10, 10)
    top, bot = _shift(pal.top, tint), _shift(pal.bot, -tint // 2)
    pal = Palette(top, bot, pal.accent, pal.text)

    size = (W * SS, H * SS)
    img = Image.new("RGBA", size, (*top, 255))
    grad = ImageDraw.Draw(img)
    for y in range(size[1]):
        grad.line([(0, y), (size[0], y)], fill=(*_lerp_color(top, bot, y / (size[1] - 1)), 255))

    motif_box: Box = (0, 0, W, 560) if layout_top else (0, 340, W, H)
    background = img.copy()
    MOTIFS.get(category, motif_children)(Pen(img), motif_box, pal, rng)

    text_color = pal.text
    if layout_top:
        # Họa tiết dừng đúng ở khung; tiêu đề nằm trên dải nền tối riêng để luôn dễ đọc
        edge = int(motif_box[3] * SS)
        img.paste(background.crop((0, edge, size[0], size[1])), (0, edge))
        panel = Pen(img)
        panel.rect((0, motif_box[3], W, H), fill=pal.dark)
        panel.rect((0, motif_box[3], W, motif_box[3] + 2), fill=pal.accent, alpha=210)
        panel.commit()
        if sum(pal.text) < 380:  # chữ tối (vd. bìa thiếu nhi) -> đổi sang kem sáng trên nền tối
            text_color = (255, 248, 236)

    draw = ImageDraw.Draw(img)
    title_top, title_h = (592, 190) if layout_top else (92, 190)
    font_title, lines, line_h = _fit_title(draw, title, 500, title_h)
    block_h = len(lines) * line_h
    y = title_top + (title_h - block_h) / 2 if layout_top else title_top
    for line in lines:
        _center_text(draw, line, font_title, y, (*text_color, 255))
        y += line_h

    font_author = ImageFont.truetype(FONT_ITALIC, 25 * SS)
    author_y = (title_top + title_h + 10) if layout_top else (y + 14)
    _center_text(draw, author or "Nhiều tác giả", font_author, author_y, (*text_color, 235))

    font_cat = ImageFont.truetype(FONT_SEMIBOLD, 17 * SS)
    cat_text = (category or "SÁCH HAY").upper()
    cat_y = 52 if not layout_top else 846
    pen = Pen(img)
    cw = draw.textlength(cat_text, font=font_cat) / SS + 8 * (len(cat_text) - 1) / 2
    pen.rect((W / 2 - cw / 2 - 18, cat_y - 8, W / 2 + cw / 2 + 18, cat_y + 32), fill=pal.dark, alpha=120, radius=20)
    pen.commit()
    draw = ImageDraw.Draw(img)
    _center_text(draw, cat_text, font_cat, cat_y, (*pal.accent, 255), spacing=2.5)

    # Gáy sách + ánh sáng nhẹ ở mép trên
    spine = Pen(img)
    for x in range(26):
        spine.rect((x, 0, x + 1, H), fill=(0, 0, 0), alpha=int(70 * (1 - x / 26)))
    spine.rect((26, 0, 28, H), fill=(255, 255, 255), alpha=26)
    spine.commit()

    out = img.convert("RGB").resize((W, H), Image.LANCZOS)
    buf = io.BytesIO()
    out.save(buf, format="WEBP", quality=90)
    return buf.getvalue()


PREVIEW_SAMPLES = [
    ("Alanna Giải Cứu Ngày Mới", "Bernard Hopf", "Sách thiếu nhi"),
    ("Những Cánh Cửa Dưới Mưa", "Elise Moreau", "Tiểu thuyết"),
    ("Ký Ức Bên Bờ Biển Lặng", "Tomas Reyes", "Hồi ký & Tự truyện"),
    ("Bí Mật Của Căn Phòng Số Mười Ba Trên Phố Cũ", "Nora Whitfield", "Trinh thám & Bí ẩn"),
    ("Làm Chủ Thời Gian", "Ivan Petrov", "Phi hư cấu & Kỹ năng"),
    ("Mùa Hè Của Những Lời Hẹn", "Sofia Marin", "Lãng mạn"),
    ("Vùng Sao Cuối Cùng", "Kenji Arata", "Khoa học viễn tưởng & Kỳ ảo"),
    ("Tuổi Mười Bảy Và Những Điều Chưa Nói", "Lena Duarte", "Văn học tuổi mới lớn"),
]


def preview(out_dir: Path) -> None:
    out_dir.mkdir(parents=True, exist_ok=True)
    tiles = []
    for i, (title, author, category) in enumerate(PREVIEW_SAMPLES):
        for variant in (0, 1):  # hai bố cục
            book_id = f"preview-{i}-{variant}"
            while (int(hashlib.md5(book_id.encode("utf-8")).hexdigest(), 16) % 2) != variant:
                book_id += "x"
            data = render_cover(title, author, category, book_id)
            tiles.append(Image.open(io.BytesIO(data)).convert("RGB"))
    cols = 8
    sheet = Image.new("RGB", (cols * 300, 2 * 450), (240, 240, 240))
    for idx, tile in enumerate(tiles):
        col, row = idx // 2, idx % 2
        sheet.paste(tile.resize((300, 450), Image.LANCZOS), (col * 300, row * 450))
    sheet.save(out_dir / "contact-sheet.png")
    tiles[0].save(out_dir / "sample-0.png")
    tiles[7].save(out_dir / "sample-3.png")
    print(f"Preview saved to {out_dir}")


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--force", action="store_true", help="Tạo lại ảnh cho cả sách đã có cover_url.")
    parser.add_argument("--preview", metavar="DIR", help="Chỉ vẽ ảnh mẫu vào thư mục DIR (không cần DB, không upload).")
    args = parser.parse_args()
    if args.preview:
        preview(Path(args.preview))
        return

    import psycopg2
    import requests
    from dotenv import dotenv_values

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
            # --force chỉ vẽ lại bìa do chính script này tạo (hoặc chưa có bìa), không đè ảnh sách tự nhập
            own_prefix = f"{supabase_url}/storage/v1/object/public/books/covers/"
            if args.force:
                where_clause = "WHERE b.cover_url IS NULL OR starts_with(b.cover_url, %(own)s)"
            else:
                where_clause = "WHERE b.cover_url IS NULL"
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
                """,
                {"own": own_prefix},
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
