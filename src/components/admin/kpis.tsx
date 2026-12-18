"use client";

import type { Data } from "@/components/admin/types";
import { Tag } from "@/components/admin/ui";
import { formatCompactINR, formatINR } from "@/lib/format";
import { istTodayISO } from "@/lib/time";

/** Four figures in Cormorant, separated by hairlines. Anything that needs a person carries a champagne tag. */
export function Kpis({ data }: { data: Data }) {
  const live = data.products.filter((p) => p.published && !p.archived);
  const available = live.filter((p) => p.status !== "Sold");
  const value = available.reduce((n, p) => n + p.price, 0);
  const requested = data.bookings.filter((b) => b.status === "requested").length;
  const upcoming = data.bookings.filter((b) => ["requested", "confirmed", "rescheduled"].includes(b.status)).length;
  const today = istTodayISO();
  const open = data.orders.filter((o) => o.stage !== "Delivered");
  const late = open.filter((o) => o.due < today).length;

  const items: Array<{ label: string; value: string; note: string; flag?: string; title?: string }> = [
    { label: "Vault value", value: formatCompactINR(value), title: formatINR(value), note: `${available.length} pieces available, ${live.length} live on the site` },
    { label: "Viewings", value: String(upcoming), note: requested ? `${requested} awaiting your confirmation` : "Everything is confirmed", flag: requested ? "Action required" : undefined },
    { label: "Orders at the karigar", value: String(open.length), note: late ? `${late} past the promised date` : "All on schedule", flag: late ? "Action required" : undefined },
    { label: "Reserved or sold", value: String(data.products.filter((p) => p.status === "Reserved for Viewing" || p.status === "Sold").length), note: "Held for a viewing, or sold" },
  ];

  return (
    <dl className="mt-8 grid gap-px border border-obsidian/10 bg-obsidian/10 sm:grid-cols-2 lg:grid-cols-4">
      {items.map((k) => (
        <div key={k.label} className="bg-alabaster p-6">
          <dt className="flex items-center justify-between gap-2">
            <span className="label !text-[0.5625rem] text-stone">{k.label}</span>
            {k.flag ? <Tag tone="gold">{k.flag}</Tag> : null}
          </dt>
          <dd className="mt-3">
            <span className="block font-serif text-4xl font-light tabular-nums tracking-[-0.02em] text-obsidian" title={k.title}>{k.value}</span>
            <span className="mt-2 block text-[0.8125rem] text-stone">{k.note}</span>
          </dd>
        </div>
      ))}
    </dl>
  );
}
