"use client";

import dynamic from "next/dynamic";
import type { Me } from "@/components/admin/ctx";

/** The whole vault is split out of the storefront bundle and loaded only for signed-in staff. */
const AdminApp = dynamic(() => import("@/components/admin/admin-app").then((m) => m.AdminApp), {
  ssr: false,
  loading: () => (
    <div className="min-h-dvh bg-ivory" aria-busy="true">
      <div className="h-16 bg-obsidian" />
    </div>
  ),
});

export function AdminLoader(props: { me: Me; csrf: string; demo: boolean }) {
  return <AdminApp {...props} />;
}
