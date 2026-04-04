import { getStoredToken } from './auth-storage';

const base = import.meta.env.VITE_API_BASE ?? '';

function parseApiErrorMessage(text: string): string {
  const trimmed = text.trim();
  if (!trimmed) return '';
  try {
    const j = JSON.parse(trimmed) as { message?: string | string[] };
    if (Array.isArray(j.message)) return j.message.join('；');
    if (typeof j.message === 'string') return j.message;
  } catch {
    /* 非 JSON 时原样返回 */
  }
  return trimmed;
}

export function getAuthHeader(): Record<string, string> {
  const t = getStoredToken();
  if (!t) return {};
  return { Authorization: `Bearer ${t}` };
}

export async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const isForm = init?.body instanceof FormData;
  const headers: Record<string, string> = {
    ...getAuthHeader(),
    ...(init?.headers as Record<string, string>),
  };
  if (!isForm && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }
  const res = await fetch(`${base}${path}`, {
    ...init,
    headers,
  });
  if (!res.ok) {
    const t = await res.text();
    if (res.status === 502 || res.status === 503) {
      throw new Error('无法连接后端：请在 ai-chat/api 目录执行 npm run start:dev（监听 3000）。');
    }
    throw new Error(parseApiErrorMessage(t) || res.statusText);
  }
  return res.json() as Promise<T>;
}

export function apiUpload(path: string, formData: FormData): Promise<Response> {
  const baseUrl = import.meta.env.VITE_API_BASE ?? '';
  return fetch(`${baseUrl}${path}`, {
    method: 'POST',
    body: formData,
    headers: getAuthHeader(),
  });
}

/** POST multipart；失败时抛出带后端信息的 Error，便于与「浏览器打开 txt」类问题区分 */
export async function apiUploadJson<T extends Record<string, unknown>>(
  path: string,
  formData: FormData,
): Promise<T> {
  const res = await apiUpload(path, formData);
  const text = await res.text();
  if (!res.ok) {
    if (res.status === 502 || res.status === 503) {
      throw new Error('无法连接后端：请在 ai-chat/api 执行 npm run start:dev。');
    }
    throw new Error(parseApiErrorMessage(text) || res.statusText);
  }
  try {
    return JSON.parse(text) as T;
  } catch {
    throw new Error('上传响应不是合法 JSON，请确认请求走到了本项目的 /api/rag/upload');
  }
}
