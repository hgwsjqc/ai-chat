import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
} from 'react';
import {
  clearStoredSession,
  getStoredPhone,
  getStoredToken,
  setStoredSession,
} from '../auth-storage';

type AuthContextValue = {
  token: string | null;
  phone: string | null;
  setSession: (token: string, phone: string) => void;
  logout: () => void;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [token, setToken] = useState<string | null>(() => getStoredToken());
  const [phone, setPhone] = useState<string | null>(() => getStoredPhone());

  const setSession = useCallback((t: string, p: string) => {
    setStoredSession(t, p);
    setToken(t);
    setPhone(p);
  }, []);

  const logout = useCallback(() => {
    clearStoredSession();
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
