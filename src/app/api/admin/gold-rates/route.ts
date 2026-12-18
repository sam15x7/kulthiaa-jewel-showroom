import { route } from "@/server/api";
import { latestRates } from "@/server/pricing";

export const GET = route({ role: "SALON_STAFF" }, async ({ store }) => {
  const rates = await store.listGoldRates();
  return { latest: latestRates(rates), history: rates.slice(-30).reverse() };
});
