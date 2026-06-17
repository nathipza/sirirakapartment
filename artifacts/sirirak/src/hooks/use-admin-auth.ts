import { useState, useEffect } from "react";

export type AdminAuthState = {
  isAdmin: boolean;
  isLoading: boolean;
  refetch: () => void;
};

export function useAdminAuth(): AdminAuthState {
  const [isAdmin, setIsAdmin] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setIsLoading(true);
    fetch("/api/admin/me", { credentials: "include" })
      .then((r) => {
        if (cancelled) return;
        if (r.ok) {
          setIsAdmin(true);
        } else {
          setIsAdmin(false);
        }
      })
      .catch(() => {
        if (!cancelled) setIsAdmin(false);
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });
    return () => { cancelled = true; };
  }, [tick]);

  const refetch = () => setTick((t) => t + 1);

  return { isAdmin, isLoading, refetch };
}
