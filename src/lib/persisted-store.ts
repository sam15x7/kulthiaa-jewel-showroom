import { useSyncExternalStore } from "react";

type Listener = () => void;

export interface PersistedStore<T> {
  subscribe: (listener: Listener) => () => void;
  getSnapshot: () => T;
  getServerSnapshot: () => T;
  set: (next: T | ((prev: T) => T)) => void;
  reset: () => void;
}

interface Options<T> {
  key: string;
  version: number;
  /** What the server (and the first client render) sees. Must be a stable reference. */
  empty: T;
  /** What a first-time visitor gets. Runs on the client only. */
  seed: () => T;
}

/**
 * A tiny localStorage-backed store for useSyncExternalStore.
 *
 * - Server and first hydration render use `empty`, so markup always matches.
 * - After hydration React switches to the real value and re-renders once.
 * - Writes notify every subscriber in this tab; the `storage` event does the same for
 *   other tabs, which is how a booking made on the storefront shows up in an open /admin tab.
 * - If storage is blocked (private mode, quota) the store keeps working in memory.
 */
export function createPersistedStore<T>(opts: Options<T>): PersistedStore<T> {
  const storageKey = `${opts.key}.v${opts.version}`;
  const listeners = new Set<Listener>();
  let cache: T | undefined;
  let lastRaw: string | null = null;
  let bound = false;

  function persist(next: T) {
    cache = next;
    const raw = JSON.stringify(next);
    lastRaw = raw;
    try {
      window.localStorage.setItem(storageKey, raw);
    } catch {
      /* storage unavailable: memory-only */
    }
  }

  function read(): T {
    if (typeof window === "undefined") return opts.empty;
    let raw: string | null = null;
    try {
      raw = window.localStorage.getItem(storageKey);
    } catch {
      if (cache === undefined) cache = opts.seed();
      return cache;
    }
    if (cache !== undefined && raw === lastRaw && raw !== null) return cache;
    if (raw === null) {
      persist(opts.seed());
      return cache as T;
    }
    try {
      cache = JSON.parse(raw) as T;
      lastRaw = raw;
    } catch {
      persist(opts.seed());
    }
    return cache as T;
  }

  function notify() {
    listeners.forEach((l) => l());
  }

  function onStorage(event: StorageEvent) {
    if (event.key === null || event.key === storageKey) notify();
  }

  return {
    subscribe(listener) {
      listeners.add(listener);
      if (!bound && typeof window !== "undefined") {
        window.addEventListener("storage", onStorage);
        bound = true;
      }
      return () => {
        listeners.delete(listener);
        if (listeners.size === 0 && bound) {
          window.removeEventListener("storage", onStorage);
          bound = false;
        }
      };
    },
    getSnapshot: read,
    getServerSnapshot: () => opts.empty,
    set(next) {
      const prev = read();
      persist(typeof next === "function" ? (next as (p: T) => T)(prev) : next);
      notify();
    },
    reset() {
      persist(opts.seed());
      notify();
    },
  };
}

export function usePersisted<T>(store: PersistedStore<T>): T {
  return useSyncExternalStore(store.subscribe, store.getSnapshot, store.getServerSnapshot);
}

const noopSubscribe = () => () => {};

/** False during server render and hydration, true afterwards. Lets a component tell "not loaded yet" from "empty". */
export function useHydrated(): boolean {
  return useSyncExternalStore(
    noopSubscribe,
    () => true,
    () => false,
  );
}
