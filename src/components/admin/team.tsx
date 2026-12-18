"use client";

import { useState } from "react";
import { useAdmin, useApi, useResource } from "@/components/admin/ctx";
import { ErrorNote, Field, Loading, PanelHeader, Tag } from "@/components/admin/ui";

interface User { id: string; username: string; displayName: string; role: "DIRECTOR" | "SALON_STAFF"; totpEnabled: boolean; disabled: boolean }

export function Team() {
  const { isDirector } = useAdmin();
  return (
    <section aria-labelledby="tm-h" className="grid gap-10">
      <PanelHeader title="Team and security" description="Your own password and sign-in protection, and who else can enter the vault." />
      <Password />
      {isDirector ? <TwoFactor /> : null}
      {isDirector ? <Users /> : null}
    </section>
  );
}

function Box({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="border border-obsidian/10 bg-alabaster p-6">
      <h3 className="font-serif text-[1.5rem] font-light text-obsidian">{title}</h3>
      <div className="mt-4">{children}</div>
    </div>
  );
}

function Password() {
  const api = useApi();
  const { toast } = useAdmin();
  const [cur, setCur] = useState("");
  const [next, setNext] = useState("");
  const [err, setErr] = useState<string | null>(null);
  async function save() {
    setErr(null);
    try {
      await api.patch("/api/auth/password", { current: cur, next });
      setCur("");
      setNext("");
      toast("Password changed. Your other devices were signed out.");
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Could not change the password.");
    }
  }
  return (
    <Box title="Change password">
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Current password" htmlFor="pw-c"><input id="pw-c" type="password" autoComplete="current-password" className="field-boxed" value={cur} onChange={(e) => setCur(e.target.value)} /></Field>
        <Field label="New password" htmlFor="pw-n" hint="At least 12 characters, with upper and lower case and a number."><input id="pw-n" type="password" autoComplete="new-password" className="field-boxed" value={next} onChange={(e) => setNext(e.target.value)} /></Field>
      </div>
      {err ? <div className="mt-4"><ErrorNote>{err}</ErrorNote></div> : null}
      <button className="btn btn-ink btn-sm mt-5" disabled={!cur || next.length < 12} onClick={save}>Change password</button>
    </Box>
  );
}

function TwoFactor() {
  const { me, toast } = useAdmin();
  const api = useApi();
  const [enabled, setEnabled] = useState(me.totpEnabled);
  const [setup, setSetup] = useState<{ secret: string; qr: string } | null>(null);
  const [code, setCode] = useState("");
  const [pw, setPw] = useState("");
  const [err, setErr] = useState<string | null>(null);

  async function begin() {
    setErr(null);
    try { setSetup(await api.post("/api/auth/totp")); } catch (e) { setErr(e instanceof Error ? e.message : "Could not start."); }
  }
  async function confirm() {
    setErr(null);
    try { await api.put("/api/auth/totp", { code }); setEnabled(true); setSetup(null); setCode(""); toast("Two-factor sign-in is on."); } catch (e) { setErr(e instanceof Error ? e.message : "That code did not work."); }
  }
  async function disable() {
    setErr(null);
    try { await api.del("/api/auth/totp", { password: pw }); setEnabled(false); setPw(""); toast("Two-factor sign-in is off."); } catch (e) { setErr(e instanceof Error ? e.message : "Could not turn it off."); }
  }

  return (
    <Box title="Two-factor sign-in">
      <p className="text-[0.9375rem] text-stone">{enabled ? "On. Signing in needs a six-digit code from your authenticator app as well as your password." : "Off. Add an authenticator app (any TOTP app) so a stolen password is not enough to enter the vault."}</p>
      {!enabled && !setup ? <button className="btn btn-ink btn-sm mt-5" onClick={begin}>Set up two-factor</button> : null}
      {setup ? (
        <div className="mt-5 grid gap-6 sm:grid-cols-[12rem_1fr]">
          {/* The QR is an SVG generated on the server from this account's secret. */}
          <div className="size-48 border border-obsidian/10 bg-white p-1" dangerouslySetInnerHTML={{ __html: setup.qr }} aria-label="QR code for your authenticator app" role="img" />
          <div>
            <p className="text-[0.875rem] text-stone">Scan the code, or enter this key by hand:</p>
            <p className="num mt-2 break-all text-[0.9375rem]">{setup.secret}</p>
            <div className="mt-4 max-w-48"><Field label="Six-digit code" htmlFor="tf-c"><input id="tf-c" inputMode="numeric" maxLength={6} className="field-boxed num" value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} /></Field></div>
            <button className="btn btn-ink btn-sm mt-4" disabled={code.length !== 6} onClick={confirm}>Confirm and turn on</button>
          </div>
        </div>
      ) : null}
      {enabled ? (
        <div className="mt-5 flex max-w-md flex-wrap items-end gap-3">
          <Field label="Password, to turn it off" htmlFor="tf-p" className="flex-1"><input id="tf-p" type="password" className="field-boxed" value={pw} onChange={(e) => setPw(e.target.value)} /></Field>
          <button className="btn btn-line btn-sm" disabled={!pw} onClick={disable}>Turn off</button>
        </div>
      ) : null}
      {err ? <div className="mt-4"><ErrorNote>{err}</ErrorNote></div> : null}
    </Box>
  );
}

function Users() {
  const api = useApi();
  const { toast, me } = useAdmin();
  const users = useResource<{ users: User[] }>("/api/admin/users");
  const [f, setF] = useState({ username: "", displayName: "", role: "SALON_STAFF", password: "" });
  const [err, setErr] = useState<string | null>(null);

  async function add() {
    setErr(null);
    try {
      await api.post("/api/admin/users", f);
      setF({ username: "", displayName: "", role: "SALON_STAFF", password: "" });
      toast("Account created.");
      await users.reload();
    } catch (e) { setErr(e instanceof Error ? e.message : "Could not create the account."); }
  }
  async function patch(u: User, body: Record<string, unknown>, msg: string) {
    try { await api.patch(`/api/admin/users/${u.id}`, body); toast(msg); await users.reload(); } catch (e) { setErr(e instanceof Error ? e.message : "Could not update."); }
  }

  return (
    <Box title="Accounts">
      {users.loading ? <Loading /> : (
        <ul className="divide-y divide-obsidian/10 border-y border-obsidian/10">
          {users.data?.users.map((u) => (
            <li key={u.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
              <div>
                <p className="text-[0.9375rem] text-obsidian">{u.displayName} <span className="num text-stone">({u.username})</span></p>
                <div className="mt-1 flex gap-2"><Tag tone={u.role === "DIRECTOR" ? "ink" : "quiet"}>{u.role === "DIRECTOR" ? "Director" : "Salon staff"}</Tag>{u.totpEnabled ? <Tag tone="gold">2FA</Tag> : null}{u.disabled ? <Tag>Disabled</Tag> : null}</div>
              </div>
              {u.id !== me.id ? (
                <div className="flex gap-4">
                  <button className="label link-edit !text-[0.5625rem] text-obsidian" onClick={() => void patch(u, { disabled: !u.disabled }, u.disabled ? "Account enabled." : "Account disabled and signed out.")}>{u.disabled ? "Enable" : "Disable"}</button>
                  <button className="label link-edit !text-[0.5625rem] text-obsidian" onClick={() => void patch(u, { role: u.role === "DIRECTOR" ? "SALON_STAFF" : "DIRECTOR" }, "Role changed.")}>Make {u.role === "DIRECTOR" ? "staff" : "Director"}</button>
                </div>
              ) : <span className="text-[0.8125rem] text-stone">You</span>}
            </li>
          ))}
        </ul>
      )}
      <h4 className="label mt-8 !text-[0.625rem] text-champagne-deep">Add an account</h4>
      <div className="mt-4 grid gap-5 sm:grid-cols-2">
        <Field label="Username" htmlFor="u-n"><input id="u-n" className="field-boxed" autoCapitalize="none" value={f.username} onChange={(e) => setF({ ...f, username: e.target.value })} /></Field>
        <Field label="Name" htmlFor="u-d"><input id="u-d" className="field-boxed" value={f.displayName} onChange={(e) => setF({ ...f, displayName: e.target.value })} /></Field>
        <Field label="Role" htmlFor="u-r"><select id="u-r" className="field-boxed" value={f.role} onChange={(e) => setF({ ...f, role: e.target.value })}><option value="SALON_STAFF">Salon staff</option><option value="DIRECTOR">Director</option></select></Field>
        <Field label="Temporary password" htmlFor="u-p" hint="At least 12 characters."><input id="u-p" type="password" autoComplete="new-password" className="field-boxed" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} /></Field>
      </div>
      {err ? <div className="mt-4"><ErrorNote>{err}</ErrorNote></div> : null}
      <button className="btn btn-ink btn-sm mt-5" disabled={!f.username || !f.displayName || f.password.length < 12} onClick={add}>Create account</button>
    </Box>
  );
}
