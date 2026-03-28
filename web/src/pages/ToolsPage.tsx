import { Link } from 'react-router-dom';

export function ToolsPage() {
  return (
    <div>
      <h1 className="mt-0 text-[1.35rem] font-semibold text-foreground">
        工具（Skills）
      </h1>
      <p className="text-sm leading-relaxed text-muted">
        每个入口对应一项 skill（SKILL.md），按需执行提取、生成等能力。
      </p>
      <div className="mt-4 grid grid-cols-[repeat(auto-fill,minmax(220px,1fr))] gap-4">
        <Link
          to="/tools/pdf"
          className="block rounded-xl border border-border bg-surface p-5 text-inherit no-underline transition-colors hover:border-accent"
        >
          <h2 className="mb-2 mt-0 text-lg font-semibold text-foreground">PDF</h2>
          <p className="m-0 text-sm text-muted">skills/pdf（SKILL.md 按需编排）</p>
        </Link>
        <Link
          to="/tools/pptx"
          className="block rounded-xl border border-border bg-surface p-5 text-inherit no-underline transition-colors hover:border-accent"
        >
          <h2 className="mb-2 mt-0 text-lg font-semibold text-foreground">PPTX</h2>
          <p className="m-0 text-sm text-muted">skills/pptx（SKILL.md 按需编排）</p>
        </Link>
      </div>
    </div>
  );
}
