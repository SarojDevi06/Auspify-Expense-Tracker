import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from 'react';
import {
  clearAuthToken,
  setAuthToken,
  setUnauthorizedHandler,
} from '../services/api.js';
import {
  getCurrentUser,
  loginUser,
  logoutUser,
  registerUser,
  updateUserProfile,
} from '../services/authService.js';
import { DEFAULT_CURRENCY } from '../utils/formatters.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [isLoading, setIsLoading] = useState(true);

  const handleUnauthorized = useCallback(() => {
    clearAuthToken();
    setUser(null);
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(handleUnauthorized);
  }, [handleUnauthorized]);

  const refreshUser = useCallback(async () => {
    try {
      const data = await getCurrentUser();
      if (data?.success && data?.user) {
        setUser(data.user);
        return data.user;
      }
      setUser(null);
      return null;
    } catch {
      clearAuthToken();
      setUser(null);
      return null;
    }
  }, []);

  useEffect(() => {
    let active = true;
    async function restoreSession() {
      setIsLoading(true);
      try {
        const data = await getCurrentUser();
        if (active && data?.success && data?.user) {
          setUser(data.user);
        }
      } catch {
        if (active) {
          clearAuthToken();
          setUser(null);
        }
      } finally {
        if (active) {
          setIsLoading(false);
        }
      }
    }
    restoreSession();
    return () => {
      active = false;
    };
  }, []);

  const register = useCallback(async (payload) => {
    const data = await registerUser(payload);
    if (data?.token) {
      setAuthToken(data.token);
    }
    setUser(data.user);
    return data;
  }, []);

  const login = useCallback(async (payload) => {
    const data = await loginUser(payload);
    if (data?.token) {
      setAuthToken(data.token);
    }
    setUser(data.user);
    return data;
  }, []);

  const logout = useCallback(async () => {
    try {
      await logoutUser();
    } finally {
      clearAuthToken();
      setUser(null);
    }
  }, []);

  const updateProfile = useCallback(async (payload) => {
    const data = await updateUserProfile(payload);
    if (data?.token) {
      setAuthToken(data.token);
    }
    if (data?.user) {
      setUser((prev) => ({ ...prev, ...data.user }));
    }
    return data;
  }, []);

  const currency = user?.preferred_currency || DEFAULT_CURRENCY;

  return (
    <AuthContext.Provider
      value={{
        user,
        currency,
        isAuthenticated: Boolean(user),
        isLoading,
        register,
        login,
        logout,
        refreshUser,
        updateProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside an AuthProvider.');
  }
  return ctx;
}
