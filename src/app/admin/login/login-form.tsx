"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

interface DemoAccount {
  role: string;
  username: string;
  password: string;
}

export function LoginForm({ demo }: { demo: DemoAccount[] | null }) {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [needCode, setNeedCode] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ username, password, ...(needCode && code ? { code } : {}) }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string; code?: string };
      if (res.ok) {
        router.replace("/admin");
        router.refresh();
        return;
      }
      if (data.code === "totp_required") {
        setNeedCode(true);
        setError(null);
      } else setError(data.error ?? "Sign-in failed.");
    } catch {
      setError("We could not reach the vault. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <form onSubmit={submit} className="mt-10 space-y-5" noValidate>
        <div>
          <label htmlFor="u" className="field-label mb-1.5 block !text-ivory/70">
            Username
          </label>
          <input id="u" autoComplete="username" autoCapitalize="none" spellCheck={false} value={username} onChange={(e) => setUsername(e.target.value)} className="field field-on-dark" required />
        </div>
        <div>
          <label htmlFor="p" className="field-label mb-1.5 block !text-ivory/70">
            Password
          </label>
          <input id="p" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} className="field field-on-dark" required />
        </div>
        {needCode ? (
          <div>
            <label htmlFor="c" className="field-label mb-1.5 block !text-ivory/70">
              Authenticator code
            </label>
            <input id="c" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} className="field field-on-dark num tracking-[0.4em]" autoFocus />
          </div>
        ) : null}
        {error ? (
          <p role="alert" className="border border-[#d98a8a]/50 px-4 py-3 text-[0.875rem] text-[#f0b4b4]">
            {error}
          </p>
        ) : null}
        <button type="submit" disabled={busy || !username || !password} className="btn btn-ivory w-full">
          {busy ? "Checking" : needCode ? "Verify and enter" : "Enter the vault"}
        </button>
      </form>

      {demo ? (
        <section className="mt-12 border border-ivory/[0.14] p-5" aria-label="Demo accounts">
          <p className="label !text-[0.5625rem] text-champagne">Demo preview</p>
          <p className="mt-2 text-[0.8125rem] leading-relaxed text-ivory/65">
            This is a preview with sample data that resets. These accounts are published on purpose and are not real credentials.
          </p>
          <ul className="mt-4 space-y-2">
            {demo.map((a) => (
              <li key={a.username}>
                <button
                  type="button"
                  onClick={() => {
                    setUsername(a.username);
                    setPassword(a.password);
                  }}
                  className="flex w-full items-baseline justify-between gap-4 border border-ivory/[0.14] px-3 py-2.5 text-left transition-colors duration-300 hover:border-champagne"
                >
                  <span className="label !text-[0.5625rem] text-ivory/80">{a.role === "DIRECTOR" ? "Director" : "Salon staff"}</span>
                  <span className="num text-[0.8125rem] text-ivory/60">{a.username}</span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </>
  );
}
