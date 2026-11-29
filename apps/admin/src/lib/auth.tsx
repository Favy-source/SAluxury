"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import type {
  AcceptInviteInput,
  AuthStatus,
  AuthUser,
  BootstrapOwnerInput,
  LoginInput,
} from "@saluxury/types";
import { apiClient } from "./api";

interface AuthContextValue {
  user: AuthUser | null;
  authStatus: AuthStatus | null;
  isLoading: boolean;
  login: (input: LoginInput) => Promise<void>;
  bootstrapOwner: (input: BootstrapOwnerInput) => Promise<void>;
  acceptInvite: (input: AcceptInviteInput) => Promise<void>;
  logout: () => Promise<void>;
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

        const me = await apiClient.getMe().catch(() => null);
        if (active && me && (me.role === "OWNER" || me.role === "STAFF")) {
          setUser(me);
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
      await apiClient.logout().catch(() => undefined);
      throw new Error("This account does not have Merchant Studio permissions.");
    }
    setUser(res.user);
  }, []);

  const bootstrapOwner = useCallback(async (input: BootstrapOwnerInput) => {
    const res = await apiClient.bootstrapOwner(input);
    setUser(res.user);
    setAuthStatus({ hasOwner: true, databaseConfigured: true });
  }, []);

  const acceptInvite = useCallback(async (input: AcceptInviteInput) => {
    const res = await apiClient.acceptInvite(input);
    setUser(res.user);
  }, []);

  const logout = useCallback(async () => {
    await apiClient.logout().catch(() => undefined);
    setUser(null);
  }, []);

  return (
    <AuthContext.Provider
      value={{ user, authStatus, isLoading, login, bootstrapOwner, acceptInvite, logout }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAdminAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAdminAuth must be used inside AuthProvider");
  return ctx;
}
