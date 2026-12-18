import { route } from "@/server/api";
import { uuid } from "@/server/crypto";
import { latestRates, previewRepricing } from "@/server/pricing";
import { publishCatalogChange } from "@/server/revalidate";
import { goldRatesInput } from "@/server/schemas";
import type { GoldRate } from "@/server/types";

/** Records the new rates and reprices every linked piece in one atomic step, with one audit entry carrying the full diff. */
export const POST = route({ role: "DIRECTOR", body: goldRatesInput }, async ({ body, store, auth, audit }) => {
  const next = Object.fromEntries(body.rates.map((r) => [r.purity, r.ratePerG]));
  const prev = latestRates(await store.listGoldRates());
  const { rows } = previewRepricing(await store.listProducts(), prev, next);
  const at = new Date().toISOString();
  const rates: GoldRate[] = body.rates.map((r) => ({ id: uuid(), purity: r.purity, ratePerG: r.ratePerG, effectiveAt: at, createdBy: auth!.user.username }));
  await store.applyRepricing(rows.map((r) => ({ id: r.id, price: r.newPrice, breakup: r.breakup })), rates);
  await audit(
    "gold.rates.update",
    "gold-rates",
    at,
    { rates: Object.fromEntries(Object.entries(prev).map(([k, v]) => [k, v?.ratePerG ?? null])), prices: rows.map((r) => ({ sku: r.sku, price: r.oldPrice })) },
    { rates: next, prices: rows.map((r) => ({ sku: r.sku, price: r.newPrice })) },
  );
  publishCatalogChange({ collections: ["diamond", "ishwaraa-gold", "taraash-polki", "kundan", "signature-bridal"] });
  const all = await store.listProducts();
  for (const r of rows) {
    const p = all.find((x) => x.id === r.id);
    if (p) publishCatalogChange({ slug: p.slug });
  }
  return { repriced: rows.length };
});
