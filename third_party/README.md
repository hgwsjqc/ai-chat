# third_party

## hgwsjqc-skills（按需安装）

本目录下的 **`hgwsjqc-skills/`** 由脚本从 GitHub 克隆，**默认不提交到 Git**（见仓库根目录 `.gitignore`）。

在仓库根目录执行：

```bash
node scripts/install-skills.mjs
```

需要本机已安装 **git**。克隆完成后可使用：

| 用途 | 路径 |
|------|------|
| PPTX Agent Skill（SKILL.md、scripts 等） | `third_party/hgwsjqc-skills/skills/pptx/` |
| PDF Agent Skill | `third_party/hgwsjqc-skills/skills/pdf/` |

**许可**：上游材料版权归 Anthropic，使用须遵守其 [LICENSE](https://github.com/hgwsjqc/skills/blob/main/skills/pptx/LICENSE.txt)。后端 PDF/PPTX **仅**通过 `markitdown` / `pypdf` 提取（无 Node 内置回退），且会检查本目录下对应 `SKILL.md` 是否存在；本目录亦可供阅读 SKILL、在 Cursor 中引用或本地脚本使用。
