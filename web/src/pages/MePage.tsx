import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';
import { useAuth } from '../context/auth-context';

export function MePage() {
  const { token, phone, logout } = useAuth();
  const [name, setName] = useState<string | null>(null);
  const [id, setId] = useState<string | null>(null);

  useEffect(() => {
    if (!token) {
      setId(null);
      setName(null);
      return;
    }
    api<{ defaultDocumentId: string | null; defaultFilename: string | null }>(
      '/api/preferences',
    ).then((p) => {
      setId(p.defaultDocumentId);
      setName(p.defaultFilename);
    });
  }, [token]);

  return (
    <div>
      <h1 className="mt-0 text-[1.35rem] font-semibold text-foreground">我的</h1>
      <section className="mb-6 rounded-[10px] border border-border bg-surface p-4">
        <h2 className="mt-0 text-base font-semibold text-foreground">账号</h2>
        {token ? (
          <>
            <p className="text-foreground">
              已登录：<strong>{phone}</strong>
            </p>
            <button
              type="button"
              className="mt-2 cursor-pointer rounded-lg border border-border bg-transparent px-3 py-1.5 text-sm text-foreground hover:border-accent"
              onClick={() => logout()}
            >
              退出登录
            </button>
          </>
        ) : (
          <p className="text-muted">
            未登录。{' '}
            <Link to="/login" className="text-accent no-underline hover:underline">
              去登录
            </Link>
          </p>
        )}
      </section>
      <section className="mb-6 rounded-[10px] border border-border bg-surface p-4">
        <h2 className="mt-0 text-base font-semibold text-foreground">默认知识库</h2>
        {token ? (
          id ? (
            <p className="text-foreground">
              当前默认文档：<strong>{name || id}</strong>
            </p>
          ) : (
            <p className="text-muted">尚未设置默认 txt</p>
          )
        ) : (
          <p className="text-muted">登录后可设置</p>
        )}
        <Link
          to="/rag"
          className="mt-2 inline-block text-accent no-underline hover:underline"
        >
          前往 RAG 管理
        </Link>
      </section>
      <section className="mb-6 rounded-[10px] border border-border bg-surface p-4 text-muted">
        <h2 className="mt-0 text-base font-semibold text-foreground">存储说明</h2>
        <p className="text-sm leading-relaxed">
          账号与上传的 .txt 元数据在 PostgreSQL；文本切块向量在 Milvus（与 rag_book 一致）。
        </p>
      </section>
    </div>
  );
}
