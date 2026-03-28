"""从 skills/pdf SKILL.md Quick Start 对齐：pypdf 逐页 extract_text。"""
import sys

from pypdf import PdfReader


def main() -> None:
    path = sys.argv[1]
    reader = PdfReader(path)
    parts: list[str] = []
    for page in reader.pages:
        parts.append(page.extract_text() or "")
    sys.stdout.write("".join(parts))


if __name__ == "__main__":
    main()
