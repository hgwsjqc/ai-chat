import { NavLink } from 'react-router-dom';
import type { ReactNode } from 'react';
import { useAuth } from '../context/auth-context';

export function Layout({ children }: { children: ReactNode }) {
  const { token, logout } = useAuth();

  return (
    <div className="flex min-h-screen flex-col">
      <header className="flex items-center justify-between border-b border-border bg-surface px-5 py-3">
        <span className="font-bold tracking-wide text-foreground">AI Chat</span>
        <nav className="flex flex-wrap items-center gap-5">
          <NavLink
            to="/"
            end
            className={({ isActive }) =>
              isActive
                ? 'font-semibold text-accent no-underline'
                : 'text-muted no-underline hover:text-foreground'
            }
          >
            聊天
          </NavLink>
          <NavLink
            to="/rag"
            className={({ isActive }) =>
              isActive
                ? 'font-semibold text-accent no-underline'
                : 'text-muted no-underline hover:text-foreground'
            }
          >
            RAG
          </NavLink>
          <NavLink
            to="/tools"
            className={({ isActive }) =>
              isActive
                ? 'font-semibold text-accent no-underline'
                : 'text-muted no-underline hover:text-foreground'
            }
          >
            工具
          </NavLink>
          <NavLink
            to="/me"
            className={({ isActive }) =>
              isActive
                ? 'font-semibold text-accent no-underline'
                : 'text-muted no-underline hover:text-foreground'
            }
          >
            我的
          </NavLink>
          {token ? (
            <button
              type="button"
              className="cursor-pointer border-0 bg-transparent p-0 text-sm text-muted hover:text-foreground"
              onClick={() => logout()}
            >
              退出
            </button>
          ) : (
            <NavLink
              to="/login"
              className="text-sm text-muted no-underline hover:text-foreground"
            >
              登录
            </NavLink>
          )}
        </nav>
      </header>
      <main className="mx-auto w-full max-w-[900px] flex-1 px-4 py-4">{children}</main>
    </div>
  );
}
