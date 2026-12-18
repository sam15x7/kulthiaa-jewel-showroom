import { redirect } from "next/navigation";
import { Suspense } from "react";
import { AdminLoader } from "@/components/admin/loader";
import { getAuth } from "@/server/auth";
import { env } from "@/server/env";

export default function AdminPage() {
  return (
    <Suspense fallback={<div className="min-h-dvh bg-obsidian" aria-busy="true" />}>
      <Gate />
    </Suspense>
  );
}

/** Server-side gate. The proxy already turned away requests with no cookie; this checks the session is real and live. */
async function Gate() {
  const auth = await getAuth();
  if (!auth) redirect("/admin/login");
  const { user, csrf } = auth;
  return (
    <AdminLoader
      me={{ id: user.id, username: user.username, displayName: user.displayName, role: user.role, totpEnabled: user.totpEnabled }}
      csrf={csrf}
      demo={env.demo}
    />
  );
}
