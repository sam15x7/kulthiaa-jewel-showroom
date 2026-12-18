import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { Wordmark } from "@/components/site/wordmark";
import { getAuth } from "@/server/auth";
import { getStore } from "@/server/store";

type Props = { searchParams: Promise<{ page?: string }> };

export default function AuditPage({ searchParams }: Props) {
  return (
    <Suspense fallback={<div className="min-h-dvh bg-ivory" aria-busy="true" />}>
      <Audit searchParams={searchParams} />
    </Suspense>
  );
}

const cell = "border-b border-obsidian/10 px-4 py-3 align-top text-[0.8125rem]";
const head = "label !text-[0.5625rem] border-b border-obsidian/15 px-4 py-3 text-left font-medium text-stone whitespace-nowrap";

/** Read-only. There is no route anywhere that edits or deletes an entry, and the database refuses it too. */
async function Audit({ searchParams }: Props) {
  const auth = await getAuth();
  if (!auth) redirect("/admin/login");
  if (auth.user.role !== "DIRECTOR") redirect("/admin");

  const page = Math.max(1, Math.min(10_000, Number((await searchParams).page) || 1));
  const store = await getStore();
  const size = 50;
  const [{ rows, total }, chain] = await Promise.all([store.listAudit(size, (page - 1) * size), store.verifyAuditChain()]);
  const pages = Math.max(1, Math.ceil(total / size));
  const json = (v: unknown) => (v === null || v === undefined ? "" : JSON.stringify(v));

  return (
    <div className="min-h-dvh bg-ivory">
      <header className="on-dark bg-obsidian text-ivory">
        <div className="wrap flex h-16 items-center justify-between">
          <Link href="/admin" aria-label="Back to the vault"><Wordmark className="max-h-10 w-36 text-ivory" /></Link>
          <Link href="/admin" className="label !text-[0.5625rem] text-ivory/80 hover:text-champagne">Back to the vault</Link>
        </div>
      </header>
      <main className="wrap pb-24 pt-10">
        <h1 className="display text-[clamp(2.4rem,4.4vw,3.6rem)] text-obsidian">Audit log</h1>
        <p className="mt-3 max-w-2xl text-stone">An append-only record of sign-ins, price edits, gold-rate changes, status changes and deletions. Each entry is sealed to the one before it.</p>
        <p className={`mt-5 inline-block border px-4 py-2 text-[0.875rem] ${chain.ok ? "border-champagne text-obsidian" : "border-[#8a2f2f] text-[#8a2f2f]"}`} role="status">
          {chain.ok ? `Chain intact: ${chain.checked} entries verified.` : `Chain broken at entry ${chain.brokenAt}. Investigate immediately.`}
        </p>
        <div className="mt-8 overflow-x-auto border border-obsidian/10 bg-alabaster">
          <table className="w-full min-w-[64rem] border-collapse">
            <thead>
              <tr>
                {["When", "Who", "Role", "Action", "Entity", "IP hash", "Before", "After"].map((h) => <th key={h} className={head} scope="col">{h}</th>)}
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  <td className={`${cell} num whitespace-nowrap`}>{new Date(r.at).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "medium", timeZone: "Asia/Kolkata" })}</td>
                  <td className={cell}>{r.actorName}</td>
                  <td className={`${cell} label !text-[0.5rem]`}>{r.role}</td>
                  <td className={`${cell} num`}>{r.action}</td>
                  <td className={cell}>{r.entity} <span className="num text-stone">{r.entityId}</span></td>
                  <td className={`${cell} num text-stone`}>{r.ipHash.slice(0, 10)}</td>
                  <td className={`${cell} num max-w-64 break-words text-stone`}>{json(r.before)}</td>
                  <td className={`${cell} num max-w-64 break-words`}>{json(r.after)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <nav className="mt-6 flex items-center justify-between text-[0.875rem]" aria-label="Pages">
          {page > 1 ? <Link className="link-quiet" href={`/admin/audit?page=${page - 1}`}>Newer</Link> : <span />}
          <span className="text-stone">Page {page} of {pages}</span>
          {page < pages ? <Link className="link-quiet" href={`/admin/audit?page=${page + 1}`}>Older</Link> : <span />}
        </nav>
      </main>
    </div>
  );
}
