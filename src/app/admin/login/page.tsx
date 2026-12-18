import { redirect } from "next/navigation";
import { Suspense } from "react";
import { Wordmark } from "@/components/site/wordmark";
import { getAuth } from "@/server/auth";
import { DEMO_ACCOUNTS, env } from "@/server/env";
import { LoginForm } from "./login-form";

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="min-h-dvh bg-obsidian" aria-busy="true" />}>
      <Login />
    </Suspense>
  );
}

async function Login() {
  if (await getAuth()) redirect("/admin");
  const demo = env.demo
    ? [
        { role: "DIRECTOR", username: DEMO_ACCOUNTS.director.username, password: DEMO_ACCOUNTS.director.password },
        { role: "SALON_STAFF", username: DEMO_ACCOUNTS.staff.username, password: DEMO_ACCOUNTS.staff.password },
      ]
    : null;
  return (
    <main className="on-dark grid min-h-dvh place-items-center bg-obsidian px-5 py-16 text-ivory">
      <div className="w-full max-w-sm">
        <Wordmark className="mx-auto w-52 text-ivory" />
        <span className="mx-auto mt-12 block h-px w-12 bg-champagne" aria-hidden="true" />
        <h1 className="display mt-8 text-center text-[2.2rem] text-ivory">Showroom vault</h1>
        <p className="mt-3 text-center text-[0.9375rem] text-ivory/60">Authorised staff only. Every sign-in is recorded.</p>
        <LoginForm demo={demo} />
      </div>
    </main>
  );
}
