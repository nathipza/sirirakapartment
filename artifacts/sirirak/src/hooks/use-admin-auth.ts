import { useState, useEffect, useCallback } from "react";
import { setAuthTokenGetter } from "@workspace/api-client-react";

const TOKEN_KEY = "sirirak_admin_token";

export type AdminAuthState = {
  isAdmin: boolean;
  isLoading: boolean;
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

  const check = useCallback(() => {
    setIsLoading(true);
    const token = getStoredToken();
    if (!token) {
      setIsAdmin(false);
      setIsLoading(false);
      return;
    }
    // Verify token is still valid with server
    fetch("/api/admin/me", {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((r) => {
        setIsAdmin(r.ok);
        if (!r.ok) clearToken();
      })
      .catch(() => setIsAdmin(false))
      .finally(() => setIsLoading(false));
  }, []);

  useEffect(() => {
    // Register token getter for all API hooks on mount
    const token = getStoredToken();
    if (token) {
      setAuthTokenGetter(() => localStorage.getItem(TOKEN_KEY));
    }
    check();
  }, [check]);

  const logout = useCallback(() => {
    clearToken();
    setIsAdmin(false);
  }, []);

  return { isAdmin, isLoading, refetch: check, logout };
}
