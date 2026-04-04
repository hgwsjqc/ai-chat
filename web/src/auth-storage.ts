/** 与登录态相关的本地存储：localStorage 持久化，避免关浏览器即丢 token；并兼容旧版仅 sessionStorage。 */

const SK_TOKEN = 'ai_chat_token';
const SK_PHONE = 'ai_chat_phone';

export function getStoredToken(): string | null {
  if (typeof window === 'undefined') return null;
  const fromLocal = localStorage.getItem(SK_TOKEN);
  if (fromLocal) return fromLocal;
  const fromSession = sessionStorage.getItem(SK_TOKEN);
  if (fromSession) {
    localStorage.setItem(SK_TOKEN, fromSession);
    const p = sessionStorage.getItem(SK_PHONE);
    if (p) localStorage.setItem(SK_PHONE, p);
    sessionStorage.removeItem(SK_TOKEN);
    sessionStorage.removeItem(SK_PHONE);
    return fromSession;
  }
  return null;
}

export function getStoredPhone(): string | null {
  if (typeof window === 'undefined') return null;
  return (
    localStorage.getItem(SK_PHONE) ||
    sessionStorage.getItem(SK_PHONE) ||
    sessionStorage.getItem('ai_chat_email')
  );
}

export function setStoredSession(token: string, phone: string): void {
  localStorage.setItem(SK_TOKEN, token);
  localStorage.setItem(SK_PHONE, phone);
  sessionStorage.setItem(SK_TOKEN, token);
  sessionStorage.setItem(SK_PHONE, phone);
  sessionStorage.removeItem('ai_chat_email');
}

export function clearStoredSession(): void {
  localStorage.removeItem(SK_TOKEN);
  localStorage.removeItem(SK_PHONE);
  sessionStorage.removeItem(SK_TOKEN);
  sessionStorage.removeItem(SK_PHONE);
  sessionStorage.removeItem('ai_chat_email');
}
