"""根据 python-pptx 生成简易演示文稿（由后端工具调用）。
标题页：填满标题并清空副标题占位符，避免保留「单击此处添加副标题」。
内容页：使用「标题与内容」版式，正文写入内容占位符（支持多行/多段），避免文字挤在标题框。"""
import json
import sys

from pptx import Presentation


def _fill_body(text_frame, text: str) -> None:
    """将多行文本写入正文区，每行一条项目符号。"""
    lines = [x.strip() for x in text.replace("\r", "").split("\n") if x.strip()]
    if not lines:
        text_frame.text = " "
        return
    text_frame.text = lines[0]
    for line in lines[1:]:
        p = text_frame.add_paragraph()
        p.text = line
        p.level = 0


def main() -> None:
    with open(sys.argv[1], encoding="utf-8") as f:
        d = json.load(f)
    path = d["path"]
    title = (d.get("title") or "").strip()
    slides = d.get("slides") or []

    prs = Presentation()
    # 0: 标题幻灯片；1: 标题与内容
    layout_title = prs.slide_layouts[0]
    layout_content = prs.slide_layouts[1]

    # ----- 封面 -----
    s0 = prs.slides.add_slide(layout_title)
    s0.shapes.title.text = title[:200] if title else " "
    # 去掉默认副标题占位文案
    try:
        for ph in s0.placeholders:
            # 0=标题 1=副标题（常见 Office 主题）
            if ph.placeholder_format.idx != 0:
                ph.text = ""
    except Exception:
        pass

    # ----- 内容页 -----
    for raw in slides[:30]:
        text = (raw or "").strip()
        if not text:
            continue
        slide = prs.slides.add_slide(layout_content)
        lines = [x.strip() for x in text.replace("\r", "").split("\n") if x.strip()]

        if len(lines) <= 1:
            # 单行：整段放正文区，标题给短标签避免空标题难看
            slide.shapes.title.text = " "
            body_ph = slide.placeholders[1]
            _fill_body(body_ph.text_frame, lines[0] if lines else " ")
        else:
            # 多行：第一行作本页标题，其余作正文列表
            slide.shapes.title.text = lines[0][:200]
            body_ph = slide.placeholders[1]
            _fill_body(body_ph.text_frame, "\n".join(lines[1:]))

    prs.save(path)


if __name__ == "__main__":
    main()
