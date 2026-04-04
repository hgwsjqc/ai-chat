import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, apiUploadJson } from '../api';
import { useAuth } from '../context/auth-context';

type Doc = {
  id: string;
  filename: string;
  createdAt: string;
  isDefault: boolean;
};

export default function RagPage() {
  const { token } = useAuth();
  const [docs, setDocs] = useState<Doc[]>([]);
  const [uploading, setUploading] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [okHint, setOkHint] = useState<string | null>(null);

  const load = useCallback(() => {
    if (!token) return;
    api<Doc[]>('/api/rag/documents')
      .then((d) => {
        setErr(null);
        setDocs(Array.isArray(d) ? d : []);
      })
      .catch((e) => {
        setDocs([]);
        setErr(
          e instanceof Error ? e.message : '无法加载文档列表',
        );
      });
  }, [token]);

  useEffect(() => {
    if (!token) {
      setDocs([]);
      return;
    }
    setErr(null);
    load();
  }, [token, load]);

  useEffect(() => {
    const block = (e: DragEvent) => {
      e.preventDefault();
    };
    window.addEventListener('dragover', block);
    window.addEventListener('drop', block);
    return () => {
      window.removeEventListener('dragover', block);
      window.removeEventListener('drop', block);
    };
  }, []);

  const runUpload = useCallback(
    async (file: File) => {
      if (!file.name.toLowerCase().endsWith('.txt')) {
        setErr('仅支持 .txt 文件');
        return;
      }
      setUploading(true);
      setErr(null);
      setOkHint(null);
      const fd = new FormData();
      fd.append('file', file);
      try {
        const res = await apiUploadJson<{ ok?: boolean; error?: string; filename?: string }>(
          '/api/rag/upload',
          fd,
        );
        if (res.error) setErr(res.error);
        else {
          setOkHint(
            res.filename ? `「${res.filename}」上传成功，可在下方设为默认。` : '上传成功。',
          );
          load();
        }
      } catch (e) {
        setErr(e instanceof Error ? e.message : '上传失败');
      } finally {
        setUploading(false);
      }
    },
    [load],
  );

  const onFileInput = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    await runUpload(f);
  };

  const onDropZoneDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const f = e.dataTransfer.files?.[0];
    if (f) void runUpload(f);
  };

  const setDefault = async (id: string) => {
    await api(`/api/rag/documents/${id}/default`, { method: 'PUT' });
    load();
  };

  const remove = async (id: string) => {
    if (!confirm('确定删除该文档？')) return;
    await api(`/api/rag/documents/${id}`, { method: 'DELETE' });
    load();
  };

  if (!token) {
    return (
      <div>
        <h1 className="mt-0 text-[1.35rem] font-semibold text-foreground">
          RAG 知识库
        </h1>
        <p className="text-muted">
          请先{' '}
          <Link to="/login" className="text-accent no-underline hover:underline">
            登录
          </Link>
        </p>
      </div>
    );
  }

  return (
    <div>
      <h1 className="mt-0 text-[1.35rem] font-semibold text-foreground">
        RAG 知识库
      </h1>
      {err && <p className="text-danger">{err}</p>}
      {okHint && !err && <p className="text-sm text-accent">{okHint}</p>}
      <div className="my-4 flex flex-col gap-3">
        <label className="inline-block w-fit cursor-pointer rounded-lg border border-border bg-surface px-4 py-2 text-sm text-foreground shadow-sm">
          {uploading ? '上传中…' : '选择 .txt 上传'}
          <input
            type="file"
            accept=".txt,text/plain"
            hidden
            disabled={uploading}
            onChange={onFileInput}
          />
        </label>
        <div
          role="presentation"
          onDragOver={(e) => {
            e.preventDefault();
            e.stopPropagation();
          }}
          onDrop={onDropZoneDrop}
          className="rounded-xl border border-dashed border-border bg-surface px-4 py-8 text-center text-sm text-muted shadow-sm"
        >
          或将 .txt 拖放到此区域
        </div>
      </div>
      <ul className="m-0 mt-4 list-none p-0">
        {docs.map((d) => (
          <li
            key={d.id}
            className="mb-2 grid grid-cols-1 gap-2 rounded-[10px] border border-border p-3 sm:grid-cols-[1fr_auto]"
          >
            <span className="col-span-full font-medium text-foreground">
              {d.filename}
              {d.isDefault && (
                <span className="ml-2 text-xs text-accent">默认</span>
              )}
            </span>
            <span className="text-xs text-muted sm:col-auto">
              {new Date(d.createdAt).toLocaleString()}
            </span>
            <div className="flex flex-wrap gap-2 sm:col-span-full sm:justify-end">
              {!d.isDefault && (
                <button
                  type="button"
                  className="cursor-pointer rounded-md border border-border bg-transparent px-2.5 py-1 text-sm text-foreground hover:border-accent"
                  onClick={() => setDefault(d.id)}
                >
                  设为默认
                </button>
              )}
              <button
                type="button"
                className="cursor-pointer rounded-md border border-danger bg-transparent px-2.5 py-1 text-sm text-danger hover:bg-danger/10"
                onClick={() => remove(d.id)}
              >
                删除
              </button>
            </div>
          </li>
        ))}
      </ul>
      {docs.length === 0 && !err && <p className="text-muted">暂无文档</p>}
    </div>
  );
}
