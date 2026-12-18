import { z } from "zod";
import { route } from "@/server/api";

const q = z.object({ page: z.coerce.number().int().min(1).max(10_000).default(1), verify: z.string().optional() });

/** Read-only, Directors only. There is no write route for the audit log anywhere in the application. */
export const GET = route({ role: "DIRECTOR", query: q }, async ({ req, store }) => {
  const p = q.parse(Object.fromEntries(req.nextUrl.searchParams));
  const size = 50;
  const { rows, total } = await store.listAudit(size, (p.page - 1) * size);
  return { rows, total, page: p.page, pages: Math.max(1, Math.ceil(total / size)), chain: p.verify ? await store.verifyAuditChain() : undefined };
});
