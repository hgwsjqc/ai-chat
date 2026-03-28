import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
} from 'react';

const SK_TOKEN = 'ai_chat_token';
const SK_PHONE = 'ai_chat_phone';

type AuthContextValue = {
  token: string | null;
  phone: string | null;
  setSession: (token: string, phone: string) => void;
  logout: () => void;
};

const AuthContext = createContext<AuthContextValue | null>(null);

function readStoredPhone(): string | null {
  return (
    sessionStorage.getItem(SK_PHONE) ||
    sessionStorage.getItem('ai_chat_email')
  );
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [token, setToken] = useState<string | null>(() =>
    sessionStorage.getItem(SK_TOKEN),
  );
  const [phone, setPhone] = useState<string | null>(() => readStoredPhone());

  const setSession = useCallback((t: string, p: string) => {
    sessionStorage.setItem(SK_TOKEN, t);
    sessionStorage.setItem(SK_PHONE, p);
    sessionStorage.removeItem('ai_chat_email');
    setToken(t);
    setPhone(p);
  }, []);

  const logout = useCallback(() => {
    sessionStorage.removeItem(SK_TOKEN);
    sessionStorage.removeItem(SK_PHONE);
    sessionStorage.removeItem('ai_chat_email');
    setToken(null);
    setPhone(null);
  }, []);

  const value = useMemo(
    () => ({ token, phone, setSession, logout }),
    [token, phone, setSession, logout],
  );

  return (
    <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
