"use client";

import { useCallback, useSyncExternalStore } from "react";
import { istTodayISO } from "@/lib/time";

export const ADMIN_TABS = ["inventory", "orders", "appointments"] as const;
export type AdminTab = (typeof ADMIN_TABS)[number];

const noopSubscribe = () => () => {};

/**
 * Today's IST date. Empty on the server and during hydration, so nothing that depends on
 * the clock is ever prerendered; the portal only mounts its panels after hydration anyway.
 */
export function useToday(): string {
  return useSyncExternalStore(
    noopSubscribe,
    () => istTodayISO(),
    () => "",
  );
}

function subscribeHash(onChange: () => void) {
  window.addEventListener("hashchange", onChange);
  return () => window.removeEventListener("hashchange", onChange);
}

function tabFromHash(hash: string): AdminTab {
  const id = hash.replace(/^#/, "");
  return (ADMIN_TABS as readonly string[]).includes(id) ? (id as AdminTab) : "inventory";
}

/** The active portal tab, kept in the URL hash so a link such as /admin#appointments opens the right one. */
export function useAdminTab(): [AdminTab, (tab: AdminTab) => void] {
  const tab = useSyncExternalStore<AdminTab>(
    subscribeHash,
    () => tabFromHash(window.location.hash),
    () => "inventory",
  );
  const setTab = useCallback((next: AdminTab) => {
    if (window.location.hash === `#${next}`) return;
    // pushState keeps the Back button useful and avoids the page jumping to an anchor.
    window.history.pushState(null, "", `#${next}`);
    window.dispatchEvent(new HashChangeEvent("hashchange"));
  }, []);
  return [tab, setTab];
}
