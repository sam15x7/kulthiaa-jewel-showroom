"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";

export interface Me {
  id: string;
  username: string;
  displayName: string;
  role: "DIRECTOR" | "SALON_STAFF";
  totpEnabled: boolean;
}

interface Ctx {
  me: Me;
  csrf: string;
  demo: boolean;
  isDirector: boolean;
  toast: (message: string) => void;
}

const AdminCtx = createContext<Ctx | null>(null);

export function useAdmin(): Ctx {
  const v = useContext(AdminCtx);
  if (!v) throw new Error("useAdmin must be used inside <AdminProvider>");
  return v;
}

export class ApiFail extends Error {
  constructor(
    public status: number,
    message: string,
    public code?: string,
    public issues?: Array<{ path: string; message: string }>,
  ) {
    super(message);
  }
}

/** Every call carries the per-session CSRF token. The server also checks the Origin header and the SameSite=Strict cookie. */
export async function call<T>(csrf: string, method: string, url: string, body?: unknown): Promise<T> {
  const res = await fetch(url, {
    method,
    credentials: "same-origin",
    headers: { "x-csrf-token": csrf, ...(body !== undefined ? { "content-type": "application/json" } : {}) },
    body: body !== undefined ? JSON.stringify(body) : undefined,
    cache: "no-store",
  });
  if (res.status === 401 && typeof window !== "undefined") {
    window.location.href = "/admin/login";
    throw new ApiFail(401, "Your session has ended. Sign in again.");
  }
  const data = (await res.json().catch(() => ({}))) as { error?: string; code?: string; issues?: Array<{ path: string; message: string }> } & T;
  if (!res.ok) throw new ApiFail(res.status, data.error ?? "Something went wrong. Nothing was changed.", data.code, data.issues);
  return data;
}

export function useApi() {
  const { csrf } = useAdmin();
  return useMemo(
    () => ({
      get: <T,>(url: string) => call<T>(csrf, "GET", url),
      post: <T,>(url: string, body?: unknown) => call<T>(csrf, "POST", url, body ?? {}),
      patch: <T,>(url: string, body: unknown) => call<T>(csrf, "PATCH", url, body),
      del: <T,>(url: string, body?: unknown) => call<T>(csrf, "DELETE", url, body),
      put: <T,>(url: string, body: unknown) => call<T>(csrf, "PUT", url, body),
    }) as const,
    [csrf],
  );
}

/** Fetch a JSON resource and keep it fresh after every write. */
export function useResource<T>(url: string | null) {
  const { csrf } = useAdmin();
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(Boolean(url));
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  const reload = useCallback(async () => {
    if (!url) return;
    try {
      const d = await call<T>(csrf, "GET", url);
      if (alive.current) {
        setData(d);
        setError(null);
      }
    } catch (e) {
      if (alive.current) setError(e instanceof Error ? e.message : "Could not load.");
    } finally {
      if (alive.current) setLoading(false);
    }
  }, [csrf, url]);

  useEffect(() => {
    if (!url) return;
    let live = true;
    call<T>(csrf, "GET", url)
      .then((d) => {
        if (live) {
          setData(d);
          setError(null);
        }
      })
      .catch((e) => {
        if (live) setError(e instanceof Error ? e.message : "Could not load.");
      })
      .finally(() => {
        if (live) setLoading(false);
      });
    return () => {
      live = false;
    };
  }, [csrf, url]);

  return { data, error, loading, reload, setData };
}

export function AdminProvider({ me, csrf, demo, children }: { me: Me; csrf: string; demo: boolean; children: ReactNode }) {
  const [message, setMessage] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const toast = useCallback((m: string) => {
    setMessage(m);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setMessage(null), 3600);
  }, []);
  return (
    <AdminCtx.Provider value={{ me, csrf, demo, isDirector: me.role === "DIRECTOR", toast }}>
      {children}
      <div role="status" aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-6 z-[80] flex justify-center px-4">
        {message ? <p className="border border-champagne/50 bg-obsidian px-5 py-3 text-[0.875rem] text-ivory">{message}</p> : null}
      </div>
    </AdminCtx.Provider>
  );
}
