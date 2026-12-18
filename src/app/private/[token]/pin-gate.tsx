"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export function PinGate({ token, client }: { token: string; client: string }) {
  const router = useRouter();
  const [pin, setPin] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!/^\d{4}$/.test(pin)) return setError("Enter the four-digit PIN.");
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/private/${encodeURIComponent(token)}/unlock`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ pin }),
      });
      if (res.ok) return router.refresh();
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      setError(data.error ?? "That PIN did not work.");
    } catch {
      setError("We could not reach the vault. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="mx-auto w-full max-w-sm text-center">
      <span className="mx-auto block h-px w-12 bg-champagne" aria-hidden="true" />
      <h1 className="display mt-8 text-[2.4rem] text-obsidian">For {client}</h1>
      <p className="mt-4 text-[0.9375rem] leading-relaxed text-stone">This lookbook is protected. Enter the four-digit PIN you were given.</p>
      <label className="field-label mt-8 block text-left" htmlFor="pin">
        PIN
      </label>
      <input
        id="pin"
        inputMode="numeric"
        autoComplete="one-time-code"
        pattern="\d{4}"
        maxLength={4}
        value={pin}
        onChange={(e) => setPin(e.target.value.replace(/\D/g, "").slice(0, 4))}
        className="field num text-center text-[1.6rem] tracking-[0.6em]"
        aria-describedby={error ? "pin-error" : undefined}
      />
      {error ? (
        <p id="pin-error" role="alert" className="mt-3 text-left text-[0.875rem] text-[#8a2f2f]">
          {error}
        </p>
      ) : null}
      <button type="submit" disabled={busy} className="btn btn-ink mt-8 w-full">
        {busy ? "Checking" : "Open lookbook"}
      </button>
    </form>
  );
}
