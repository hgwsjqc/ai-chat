"""根据 SKILL 文档中 reportlab 思路生成简易 PDF（由后端工具调用）。
中文需注册 TTF/TTC 字体，Helvetica 不支持 CJK，否则会显示为方块。"""
import json
import os
import sys
from pathlib import Path

from reportlab.lib.pagesizes import A4
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.pdfgen import canvas


def _register_cjk_font() -> str | None:
    """注册首个可用的中文字体，返回注册名；失败则返回 None。"""
    candidates: list[tuple[Path, int | None]] = []
    if sys.platform == "win32":
        windir = os.environ.get("WINDIR", "C:\\Windows")
        fdir = Path(windir) / "Fonts"
        # (path, subfontIndex for .ttc or None for .ttf)
        for name in (
            "msyh.ttc",
            "msyhbd.ttc",
            "simhei.ttf",
            "simsun.ttc",
            "msyh.ttf",
        ):
            p = fdir / name
            idx = 0 if p.suffix.lower() == ".ttc" else None
            candidates.append((p, idx))
    else:
        for p in (
            Path("/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc"),
            Path("/usr/share/fonts/truetype/noto/NotoSansCJK-Regular.ttc"),
            Path("/usr/share/fonts/truetype/wqy/wqy-microhei.ttc"),
        ):
            candidates.append((p, 0 if str(p).endswith(".ttc") else None))

    for p, subfont_idx in candidates:
        if not p.exists():
            continue
        try:
            font_name = "SkillCJK"
            if subfont_idx is not None:
                pdfmetrics.registerFont(
                    TTFont(font_name, str(p), subfontIndex=subfont_idx),
                )
            else:
                pdfmetrics.registerFont(TTFont(font_name, str(p)))
            return font_name
        except Exception:
            continue
    return None


def main() -> None:
    with open(sys.argv[1], encoding="utf-8") as f:
        d = json.load(f)
    path = d["path"]
    title = d["title"]
    body = (d.get("body") or "").replace("\r\n", "\n")

    font = _register_cjk_font()
    if not font:
        font = "Helvetica"

    c = canvas.Canvas(path, pagesize=A4)
    _w, h = A4
    c.setFont(font, 16)
    c.drawString(40, h - 40, title[:500])
    c.setFont(font, 11)
    y = h - 70
    for line in body.split("\n")[:200]:
        if y < 50:
            c.showPage()
            c.setFont(font, 11)
            y = h - 40
        c.drawString(40, y, line[:1000])
        y -= 14
    c.save()


if __name__ == "__main__":
    main()
