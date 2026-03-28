import { Link } from 'react-router-dom';

export function ToolSubheader({
  title,
  backTo = '/tools',
}: {
  title: string;
  backTo?: string;
}) {
  return (
    <div className="mb-4 flex items-center gap-3">
      <Link
        to={backTo}
        className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-border text-lg leading-none text-foreground no-underline hover:border-accent hover:text-accent"
        aria-label="返回"
        title="返回"
      >
        ←
      </Link>
      <h1 className="m-0 text-[1.35rem] font-semibold text-foreground">{title}</h1>
    </div>
  );
}
