"use client";

import { useState } from "react";
import { useAdmin, useApi, useResource } from "@/components/admin/ctx";
import type { Data } from "@/components/admin/types";
import { ErrorNote, Field, Loading, PanelHeader, th, td } from "@/components/admin/ui";
import { cn, formatINR, pluralise } from "@/lib/format";

type Purity = "22K" | "18K" | "14K";
const PURITIES: Purity[] = ["22K", "18K", "14K"];

interface Rates {
  latest: Partial<Record<Purity, { ratePerG: number; effectiveAt: string; createdBy: string }>>;
  history: Array<{ id: string; purity: Purity; ratePerG: number; effectiveAt: string; createdBy: string }>;
}
interface Preview {
  rows: Array<{ id: string; sku: string; name: string; purity: Purity; goldWeightG: number; oldPrice: number; newPrice: number; delta: number }>;
  skipped: { baseline: Purity[]; unlinked: number };
}

export function Gold({ data }: { data: Data }) {
  const { isDirector, toast } = useAdmin();
  const api = useApi();
  const rates = useResource<Rates>("/api/admin/gold-rates");
  const [input, setInput] = useState<Record<Purity, string>>({ "22K": "", "18K": "", "14K": "" });
  const [preview, setPreview] = useState<Preview | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const body = () => ({
    rates: PURITIES.filter((p) => input[p].trim() !== "").map((p) => ({ purity: p, ratePerG: Number(input[p].replace(/[, ]/g, "")) })),
  });

  async function run() {
    setBusy(true);
    setError(null);
    try {
      setPreview(await api.post<Preview>("/api/admin/gold-rates/preview", body()));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not preview.");
    } finally {
      setBusy(false);
    }
  }

  async function apply() {
    setBusy(true);
    setError(null);
    try {
      const res = await api.post<{ repriced: number }>("/api/admin/gold-rates/apply", body());
      toast(`Rates recorded. ${pluralise(res.repriced, "piece")} repriced.`);
      setPreview(null);
      setInput({ "22K": "", "18K": "", "14K": "" });
      await Promise.all([rates.reload(), data.reload.products()]);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Nothing was changed.");
    } finally {
      setBusy(false);
    }
  }

  const total = preview?.rows.reduce((n, r) => n + r.delta, 0) ?? 0;

  return (
    <section aria-labelledby="gr-h">
      <PanelHeader title="Gold rates" description="Enter today’s rate per gram. Preview what every gold-linked piece would cost, then apply it in one step. The change is recorded in the audit log." />

      {rates.loading ? (
        <div className="mt-8"><Loading /></div>
      ) : (
        <dl className="mt-8 grid gap-px border border-obsidian/10 bg-obsidian/10 sm:grid-cols-3">
          {PURITIES.map((p) => (
            <div key={p} className="bg-alabaster p-5">
              <dt className="label !text-[0.5625rem] text-stone">{p} per gram</dt>
              <dd className="price mt-2 text-[2.2rem] font-light">{rates.data?.latest[p] ? formatINR(rates.data.latest[p]!.ratePerG) : "Not set"}</dd>
              {rates.data?.latest[p] ? <p className="mt-1 text-[0.8125rem] text-stone">Set {new Date(rates.data.latest[p]!.effectiveAt).toLocaleDateString("en-IN", { dateStyle: "medium" })} by {rates.data.latest[p]!.createdBy}</p> : null}
            </div>
          ))}
        </dl>
      )}

      {isDirector ? (
        <div className="mt-10 border border-obsidian/10 bg-alabaster p-6">
          <h3 className="font-serif text-[1.5rem] font-light text-obsidian">Today’s rates</h3>
          <div className="mt-4 grid gap-5 sm:grid-cols-3">
            {PURITIES.map((p) => (
              <Field key={p} label={`${p}, INR per gram`} htmlFor={`g-${p}`}>
                <input id={`g-${p}`} inputMode="decimal" className="field-boxed num" value={input[p]} onChange={(e) => { setInput((c) => ({ ...c, [p]: e.target.value })); setPreview(null); }} />
              </Field>
            ))}
          </div>
          <div className="mt-6 flex flex-wrap items-center gap-3">
            <button className="btn btn-line btn-sm" onClick={run} disabled={busy || body().rates.length === 0}>Preview repricing</button>
            {preview ? <button className="btn btn-ink btn-sm" onClick={apply} disabled={busy || preview.rows.length + body().rates.length === 0}>Apply and reprice {pluralise(preview.rows.length, "piece")}</button> : null}
          </div>
          {error ? <div className="mt-4"><ErrorNote>{error}</ErrorNote></div> : null}

          {preview ? (
            <div className="mt-8">
              {preview.skipped.baseline.length ? (
                <p className="mb-4 border border-champagne/50 px-4 py-3 text-[0.875rem] text-stone">
                  {preview.skipped.baseline.join(", ")} had no earlier rate, so this entry is recorded as the baseline and those pieces keep their current price.
                </p>
              ) : null}
              {preview.rows.length ? (
                <>
                  <div className="overflow-x-auto border border-obsidian/10">
                    <table className="w-full min-w-[40rem] border-collapse">
                      <thead>
                        <tr>
                          <th className={th}>Piece</th>
                          <th className={th}>Gold</th>
                          <th className={cn(th, "text-right")}>Old price</th>
                          <th className={cn(th, "text-right")}>New price</th>
                          <th className={cn(th, "text-right")}>Change</th>
                        </tr>
                      </thead>
                      <tbody>
                        {preview.rows.map((r) => (
                          <tr key={r.id}>
                            <td className={td}><span className="label !text-[0.5625rem] text-stone">{r.sku}</span><br />{r.name}</td>
                            <td className={cn(td, "num text-stone")}>{r.purity}, {r.goldWeightG} g</td>
                            <td className={cn(td, "price text-right")}>{formatINR(r.oldPrice)}</td>
                            <td className={cn(td, "price text-right")}>{formatINR(r.newPrice)}</td>
                            <td className={cn(td, "num text-right", r.delta > 0 ? "text-obsidian" : "text-champagne-deep")}>{r.delta > 0 ? "+" : "−"}{formatINR(Math.abs(r.delta))}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <p className="mt-3 text-[0.875rem] text-stone">Net change across {pluralise(preview.rows.length, "piece")}: <span className="num text-obsidian">{total >= 0 ? "+" : "−"}{formatINR(Math.abs(total))}</span>. Prices include GST at the rate shown in each piece’s breakup.</p>
                </>
              ) : (
                <p className="text-[0.9375rem] text-stone">No piece would change price with these rates.</p>
              )}
            </div>
          ) : null}
        </div>
      ) : (
        <p className="mt-8 border border-obsidian/10 bg-alabaster px-5 py-4 text-[0.9375rem] text-stone">Only a Director can change the gold rate or reprice the vault.</p>
      )}

      {rates.data?.history.length ? (
        <details className="mt-8 border-y border-obsidian/10">
          <summary className="label flex min-h-12 cursor-pointer items-center !text-[0.625rem] text-obsidian">Rate history</summary>
          <ul className="pb-4 text-[0.875rem]">
            {rates.data.history.map((h) => (
              <li key={h.id} className="flex justify-between gap-4 border-t border-obsidian/10 py-2">
                <span className="num">{h.purity}</span>
                <span className="price text-[1.05rem]">{formatINR(h.ratePerG)}</span>
                <span className="text-stone">{new Date(h.effectiveAt).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}, {h.createdBy}</span>
              </li>
            ))}
          </ul>
        </details>
      ) : null}
    </section>
  );
}
