import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../api';
import { useAuth } from '../context/auth-context';

export function LoginPage() {
  const nav = useNavigate();
  const { setSession } = useAuth();
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [err, setErr] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr(null);
    const digits = phone.replace(/\D/g, '');
    if (digits.length !== 11 || !/^1[3-9]\d{9}$/.test(digits)) {
      setErr('请输入 11 位中国大陆手机号');
      return;
    }
    setLoading(true);
    try {
      const path = mode === 'login' ? '/api/auth/login' : '/api/auth/register';
      const res = await api<{ token: string; user: { phone: string } }>(path, {
        method: 'POST',
        body: JSON.stringify({ phone: digits, password }),
      });
      setSession(res.token, res.user.phone);
      nav('/');
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-md">
      <h1 className="mt-0 text-[1.35rem] font-semibold text-foreground">
        {mode === 'login' ? '登录' : '注册'}
      </h1>
      <p className="text-sm text-muted">
        使用手机号注册/登录；RAG 向量在 Milvus，账号与文档元数据在 PostgreSQL。
      </p>
      {err && <p className="text-danger whitespace-pre-wrap break-words">{err}</p>}
      <form onSubmit={submit} className="mt-4 flex flex-col gap-3">
        <label className="flex flex-col gap-1 text-sm text-foreground">
          手机号
          <input
            type="tel"
            inputMode="numeric"
            autoComplete="tel"
            placeholder="11 位手机号"
            maxLength={11}
            required
            className="rounded-lg border border-border bg-input px-3 py-2 font-inherit text-foreground"
            value={phone}
            onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').slice(0, 11))}
          />
        </label>
        <label className="flex flex-col gap-1 text-sm text-foreground">
          密码（至少 6 位）
          <input
            type="password"
            required
            minLength={6}
            autoComplete={
              mode === 'login' ? 'current-password' : 'new-password'
            }
            className="rounded-lg border border-border bg-input px-3 py-2 font-inherit text-foreground"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </label>
        <button
          type="submit"
          disabled={loading}
          className="cursor-pointer rounded-lg border-0 bg-accent px-4 py-2 font-semibold text-[#0b0d11] disabled:opacity-50"
        >
          {loading ? '请稍候…' : mode === 'login' ? '登录' : '注册'}
        </button>
      </form>
      <p className="mt-4 text-sm text-muted">
        {mode === 'login' ? (
          <>
            没有账号？{' '}
            <button
              type="button"
              className="cursor-pointer border-0 bg-transparent p-0 text-accent underline"
              onClick={() => {
                setMode('register');
                setErr(null);
              }}
            >
              注册
            </button>
          </>
        ) : (
          <>
            已有账号？{' '}
            <button
              type="button"
              className="cursor-pointer border-0 bg-transparent p-0 text-accent underline"
              onClick={() => {
                setMode('login');
                setErr(null);
              }}
            >
              登录
            </button>
          </>
        )}
        {' · '}
        <Link to="/" className="text-accent no-underline hover:underline">
          返回聊天
        </Link>
      </p>
    </div>
  );
}
