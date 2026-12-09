import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  fetchCurrentUser,
  loginUser as apiLoginUser,
  registerUser as apiRegisterUser,
} from '../services/pgService';

const TOKEN_STORAGE_KEY = 'stayora_auth_token';
const AuthContext = createContext(null);

function readStoredToken() {
  return localStorage.getItem(TOKEN_STORAGE_KEY) || sessionStorage.getItem(TOKEN_STORAGE_KEY) || '';
}

export function AuthProvider({ children }) {
  const [token, setToken] = useState(readStoredToken);
  const [user, setUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(Boolean(readStoredToken()));

  const persistSession = useCallback((nextToken, nextUser, rememberMe = true) => {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
    sessionStorage.removeItem(TOKEN_STORAGE_KEY);

    if (nextToken) {
      const storage = rememberMe ? localStorage : sessionStorage;
      storage.setItem(TOKEN_STORAGE_KEY, nextToken);
      setToken(nextToken);
      setUser(nextUser || null);
    } else {
      setToken('');
      setUser(null);
    }
  }, []);

  useEffect(() => {
    if (!token) {
      setUser(null);
      setAuthLoading(false);
      return;
    }

    const controller = new AbortController();
    setAuthLoading(true);
    fetchCurrentUser(token, controller.signal)
      .then((res) => {
        setUser(res.user || null);
      })
      .catch((err) => {
        if (err.name === 'AbortError') return;
        persistSession('', null);
      })
      .finally(() => {
        setAuthLoading(false);
      });

    return () => controller.abort();
  }, [token, persistSession]);

  const login = useCallback(
    async ({ email, password, role, rememberMe = true }) => {
      const result = await apiLoginUser({ email, password, role });
      persistSession(result.token, result.user, rememberMe);
      return result.user;
    },
    [persistSession]
  );

  const register = useCallback(
    async ({ name, email, phone, password, role }) => {
      const result = await apiRegisterUser({ name, email, phone, password, role });
      persistSession(result.token, result.user, true);
      return result.user;
    },
    [persistSession]
  );

  const logout = useCallback(() => {
    persistSession('', null);
  }, [persistSession]);

  return (
    <AuthContext.Provider value={{ token, user, authLoading, login, register, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
