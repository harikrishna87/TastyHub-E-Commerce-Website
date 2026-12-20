import React, { createContext, useState, useEffect, useCallback, ReactNode, useRef } from 'react';
import axios from 'axios';
import { AuthContextType, IUser } from '../types';

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const clearLegacyAuthStorage = () => {
  try {
    localStorage.removeItem('user');
    localStorage.removeItem('token');
    localStorage.removeItem('remember_token');
    localStorage.removeItem('remember_me_flag');

    sessionStorage.removeItem('user');
    sessionStorage.removeItem('token');
    sessionStorage.removeItem('remember_token');
    sessionStorage.removeItem('remember_me_flag');
  } catch (e) {
    console.error('Failed to clear legacy storage:', e);
  }
};

interface AuthProviderProps {
  children: ReactNode;
}

const AuthProvider: React.FC<AuthProviderProps> = ({ children }) => {
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(false);
  const [user, setUser] = useState<IUser | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [, setIsLoggingOut] = useState<boolean>(false);
  const isLoggingOutRef = useRef<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const backendUrl = import.meta.env.VITE_BACKEND_URL;

  const login = useCallback((userData: IUser) => {
    clearLegacyAuthStorage();
    setIsAuthenticated(true);
    setUser(userData);
    setError(null);
  }, []);

  const logout = useCallback(async (redirectTo?: string) => {
    if (isLoggingOutRef.current) {
      return;
    }

    isLoggingOutRef.current = true;
    setIsLoggingOut(true);

    try {
      await axios.post(
        `${backendUrl}/api/auth/logout`,
        {},
        {
          withCredentials: true,
          timeout: 5000,
        }
      );
    } catch (err: any) {
      console.error('Server logout failed:', err);
      setError('Logout failed on server. Clearing local session.');
    }

    clearLegacyAuthStorage();
    try {
      localStorage.setItem('logout_intentional', 'true');
    } catch {
      // ignore storage errors
    }

    if (redirectTo) {
      isLoggingOutRef.current = false;
      window.location.replace(redirectTo);
      return;
    }

    setIsAuthenticated(false);
    setUser(null);
    setIsLoggingOut(false);
    isLoggingOutRef.current = false;
  }, [backendUrl]);

  useEffect(() => {
    let active = true;
    const hydrateSession = async () => {
      clearLegacyAuthStorage();
      try {
        const res = await axios.get(`${backendUrl}/api/auth/getme`, {
          withCredentials: true,
        });
        if (!active) return;
        if (res.data?.success && res.data.user) {
          setIsAuthenticated(true);
          setUser(res.data.user);
        } else {
          setIsAuthenticated(false);
          setUser(null);
        }
      } catch {
        if (!active) return;
        setIsAuthenticated(false);
        setUser(null);
      } finally {
        if (active) setIsLoading(false);
      }
    };

    hydrateSession();
    return () => {
      active = false;
    };
  }, [backendUrl]);

  const value: AuthContextType = {
    isAuthenticated,
    user,
    login,
    logout,
    isLoading,
    error,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export { AuthContext, AuthProvider };
