import { useCallback, useState } from 'react';
import { ToolSubheader } from '../components/ToolSubheader';

type Props = {
  title: string;
  /** 对应 third_party/.../skills/{pdf|pptx}/SKILL.md */
  skill: 'pdf' | 'pptx';
  accept: string;
  filePickLabel: string;
};

type Artifact = { filename: string; url: string };

export function DocumentSkillPage({
  title,
  skill,
  accept,
  filePickLabel,
}: Props) {
  const [file, setFile] = useState<File | null>(null);
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [reply, setReply] = useState('');
  const [artifacts, setArtifacts] = useState<Artifact[]>([]);
  const [dragOver, setDragOver] = useState(false);

  const base = import.meta.env.VITE_API_BASE ?? '';

  const setFileFromList = useCallback((f: File | undefined) => {
    if (f) setFile(f);
  }, []);

  const runSkill = async () => {
    const m = message.trim();
    if (!m) {
      setErr('请说明你的目标（例如：提取全文并总结；或生成一份简易 PDF）');
      return;
    }
    setLoading(true);
    setErr(null);
    setReply('');
    setArtifacts([]);
    try {
      const fd = new FormData();
      fd.append('skill', skill);
      fd.append('message', m);
      if (file) fd.append('file', file);
      const res = await fetch(`${base}/api/skills/run`, {
        method: 'POST',
        body: fd,
      });
      const data = (await res.json()) as {
        reply?: string;
        artifacts?: Artifact[];
        message?: string | string[];
      };
      if (!res.ok) {
        const msg = Array.isArray(data.message)
          ? data.message.join('; ')
          : data.message || '执行失败';
        throw new Error(msg);
      }
      setReply(data.reply || '');
      setArtifacts(data.artifacts || []);
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  };

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragOver(false);
    setFileFromList(e.dataTransfer.files?.[0]);
  };

  return (
    <div>
      <ToolSubheader title={title} />

      <div
        className={`mt-4 rounded-xl border-2 border-dashed px-4 py-8 text-center transition-colors ${
          dragOver
            ? 'border-accent bg-accent/10'
            : 'border-border bg-surface/50'
        }`}
        onDrop={onDrop}
        onDragOver={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setDragOver(true);
        }}
        onDragLeave={(e) => {
          e.preventDefault();
          setDragOver(false);
        }}
      >
        <p className="mb-3 text-sm text-muted">
          可选：上传文件供 Skill 抽取或分析；纯生成类需求可不选文件
        </p>
        <label className="inline-block cursor-pointer rounded-lg border border-border bg-surface px-4 py-2 text-sm text-foreground hover:border-accent">
          {filePickLabel}
          <input
            type="file"
            accept={accept}
            hidden
            disabled={loading}
            onChange={(e) => {
              setFileFromList(e.target.files?.[0]);
              e.target.value = '';
            }}
          />
        </label>
        {file && (
          <p className="mt-2 text-xs text-muted">已选：{file.name}</p>
        )}
      </div>

      <div className="mt-4">
        <label className="text-sm font-medium text-foreground">
          要做什么（将按 SKILL.md 编排执行）
        </label>
        <textarea
          className="mt-1 min-h-[120px] w-full rounded-[10px] border border-border bg-input p-3 font-inherit text-sm text-foreground placeholder:text-muted"
          value={message}
          disabled={loading}
          placeholder={
            skill === 'pdf'
              ? '例如：提取附件全文并列出联系方式；或生成标题为「说明」、正文两段的 PDF。'
              : '例如：提取幻灯片全部文字；或生成标题为「汇报」、三页要点的简易 PPTX。'
          }
          onChange={(e) => setMessage(e.target.value)}
        />
      </div>

      <button
        type="button"
        className="mt-3 cursor-pointer rounded-lg border-0 bg-accent px-4 py-2 text-sm font-semibold text-[#0b0d11] disabled:opacity-50"
        disabled={loading || !message.trim()}
        onClick={() => void runSkill()}
      >
        {loading ? '执行中…' : '按 Skill 执行'}
      </button>

      {err && <p className="mt-3 text-danger">{err}</p>}

      {reply && (
        <section className="mt-6 border-t border-border pt-6">
          <h2 className="mb-2 text-base font-semibold text-foreground">结果</h2>
          <div className="whitespace-pre-wrap rounded-xl border border-border bg-surface px-4 py-3 text-sm leading-relaxed text-foreground">
            {reply}
          </div>
        </section>
      )}

      {artifacts.length > 0 && (
        <section className="mt-4">
          <h2 className="mb-2 text-base font-semibold text-foreground">生成文件</h2>
          <ul className="m-0 list-none space-y-2 p-0">
            {artifacts.map((a) => (
              <li key={a.filename}>
                <a
                  href={`${base}${a.url}`}
                  className="text-accent underline"
                  download
                  target="_blank"
                  rel="noreferrer"
                >
                  {a.filename}
                </a>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
