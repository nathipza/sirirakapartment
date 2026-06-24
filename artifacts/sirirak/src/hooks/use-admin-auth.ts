import { useState, useEffect, useCallback } from "react";
import { setAuthTokenGetter } from "@workspace/api-client-react";

const TOKEN_KEY = "sirirak_admin_token";

export type ManagerInfo = {
  id: number;
  email: string;
  isSuperAdmin: boolean;
};

export type AdminAuthState = {
  isAdmin: boolean;
  isLoading: boolean;
  manager: ManagerInfo | null;
  refetch: () => void;
  logout: () => void;
};

export function getStoredToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function storeToken(token: string): void {
  try {
    localStorage.setItem(TOKEN_KEY, token);
    setAuthTokenGetter(() => localStorage.getItem(TOKEN_KEY));
  } catch {
    // ignore
  }
}

export function clearToken(): void {
  try {
    localStorage.removeItem(TOKEN_KEY);
    setAuthTokenGetter(null);
  } catch {
    // ignore
  }
}

export function useAdminAuth(): AdminAuthState {
  const [isAdmin, setIsAdmin] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [manager, setManager] = useState<ManagerInfo | null>(null);

  const check = useCallback(() => {
    setIsLoading(true);
    const token = getStoredToken();
    if (!token) {
      setIsAdmin(false);
      setManager(null);
      setIsLoading(false);
      return;
    }
    fetch("/api/admin/me", {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then(async (r) => {
        const data = await r.json() as { isAdmin: boolean; manager: ManagerInfo | null };
        setIsAdmin(data.isAdmin ?? false);
        setManager(data.manager ?? null);
        if (!r.ok) clearToken();
      })
      .catch(() => {
        setIsAdmin(false);
        setManager(null);
      })
      .finally(() => setIsLoading(false));
  }, []);

  useEffect(() => {
    const token = getStoredToken();
    if (token) {
      setAuthTokenGetter(() => localStorage.getItem(TOKEN_KEY));
    }
    check();
  }, [check]);

  const logout = useCallback(() => {
    clearToken();
    setIsAdmin(false);
    setManager(null);
  }, []);

  return { isAdmin, isLoading, manager, refetch: check, logout };
}
