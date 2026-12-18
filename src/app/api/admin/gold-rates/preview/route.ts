import { route } from "@/server/api";
import { latestRates, previewRepricing } from "@/server/pricing";
import { goldRatesInput } from "@/server/schemas";

/** The diff table: old against new indicative prices for every gold-weight-linked piece. Changes nothing. */
export const POST = route({ role: "DIRECTOR", body: goldRatesInput }, async ({ body, store }) => {
  const next = Object.fromEntries(body.rates.map((r) => [r.purity, r.ratePerG]));
  const prev = latestRates(await store.listGoldRates());
  const { rows, skipped } = previewRepricing(await store.listProducts(), prev, next);
  return { rows, skipped, previous: Object.fromEntries(Object.entries(prev).map(([k, v]) => [k, v?.ratePerG])), next };
});
