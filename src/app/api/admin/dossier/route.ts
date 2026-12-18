import { z } from "zod";
import { route } from "@/server/api";
import { ApiError } from "@/server/auth";
import { buildDossier } from "@/server/dossier";
import type { StoredProduct } from "@/server/types";

const q = z.object({ piece: z.string().max(64).optional(), booking: z.string().max(64).optional() });

/** A printable PDF: proforma estimate for one piece, or a viewing dossier for a booking's pieces. */
export const GET = route({ role: "SALON_STAFF", query: q }, async ({ req, store, audit }) => {
  const p = q.parse(Object.fromEntries(req.nextUrl.searchParams));
  const origin = req.nextUrl.origin;
  const products = await store.listProducts();
  let pieces: StoredProduct[] = [];
  let title = "Proforma estimate";
  let ref = "";
  let booking;
  if (p.booking) {
    booking = await store.getBooking(p.booking);
    if (!booking) throw new ApiError(404, "That booking no longer exists.", "not_found");
    pieces = booking.skus.map((s) => products.find((x) => x.sku === s)).filter((x): x is StoredProduct => Boolean(x));
    if (!pieces.length) throw new ApiError(400, "This booking has no pieces attached yet.", "invalid");
    title = "Viewing dossier and proforma estimate";
    ref = booking.ref;
  } else if (p.piece) {
    const piece = products.find((x) => x.id === p.piece);
    if (!piece) throw new ApiError(404, "That piece no longer exists.", "not_found");
    pieces = [piece];
    ref = `PF-${piece.sku}`;
  } else throw new ApiError(400, "Choose a piece or a booking.", "invalid");
  const bytes = await buildDossier({ title, ref, pieces, booking, origin });
  await audit("dossier.generate", p.booking ? "booking" : "product", p.booking ? ref : pieces[0].sku);
  return new Response(Buffer.from(bytes), { headers: { "Content-Type": "application/pdf", "Content-Disposition": `attachment; filename="kulthiaa-${ref}.pdf"`, "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" } });
});
