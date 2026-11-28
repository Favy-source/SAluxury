"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import type { AuthStatus, AuthUser, BootstrapOwnerInput, LoginInput } from "@saluxury/types";
import { ADMIN_TOKEN_KEY, apiClient, getStoredAdminToken } from "./api";

interface AuthContextValue {
  user: AuthUser | null;
  authStatus: AuthStatus | null;
  isLoading: boolean;
  login: (input: LoginInput) => Promise<void>;
  bootstrapOwner: (input: BootstrapOwnerInput) => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [authStatus, setAuthStatus] = useState<AuthStatus | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let active = true;

    async function hydrate() {
      try {
        const status = await apiClient.getAuthStatus().catch(() => null);
        if (active) setAuthStatus(status);

        const token = getStoredAdminToken();
        if (token) {
          const me = await apiClient.getMe();
          if (active && (me.role === "OWNER" || me.role === "STAFF")) {
            setUser(me);
          } else if (active) {
            window.localStorage.removeItem(ADMIN_TOKEN_KEY);
          }
        }
      } catch {
        if (typeof window !== "undefined") {
          window.localStorage.removeItem(ADMIN_TOKEN_KEY);
        }
      } finally {
        if (active) setIsLoading(false);
      }
    }

    void hydrate();
    return () => {
      active = false;
    };
  }, []);

  const login = useCallback(async (input: LoginInput) => {
    const res = await apiClient.login(input);
    if (res.user.role !== "OWNER" && res.user.role !== "STAFF") {
      throw new Error("This account does not have Merchant Studio permissions.");
    }
    window.localStorage.setItem(ADMIN_TOKEN_KEY, res.token);
    setUser(res.user);
  }, []);

  const bootstrapOwner = useCallback(async (input: BootstrapOwnerInput) => {
    const res = await apiClient.bootstrapOwner(input);
    window.localStorage.setItem(ADMIN_TOKEN_KEY, res.token);
    setUser(res.user);
    setAuthStatus({ hasOwner: true, databaseConfigured: true });
  }, []);

  const logout = useCallback(() => {
    window.localStorage.removeItem(ADMIN_TOKEN_KEY);
    setUser(null);
  }, []);

  return (
    <AuthContext.Provider value={{ user, authStatus, isLoading, login, bootstrapOwner, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAdminAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAdminAuth must be used inside AuthProvider");
  return ctx;
}
