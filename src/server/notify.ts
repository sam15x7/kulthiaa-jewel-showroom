import "server-only";
import { env } from "./env";
import type { Booking } from "@/lib/types";

/** The concierge email for a new Private Viewing request. In demo mode (or with no RESEND_API_KEY) it is logged, not sent. */
export async function notifyBooking(b: Booking, pieces: string[]): Promise<{ sent: boolean; reason?: string }> {
  const lines = [
    `Reference ${b.ref}`,
    `${b.mode === "video" ? "WhatsApp video consultation" : "Showroom viewing"} on ${b.date} at ${b.time} IST${b.clientZone ? ` (client zone ${b.clientZone})` : ""}`,
    `Client: ${b.name}  |  ${b.phone}`,
    `Occasion: ${b.occasion}`,
    pieces.length ? `Pieces: ${pieces.join(", ")}` : "Pieces: none chosen yet",
    b.notes ? `Notes: ${b.notes}` : "",
  ].filter(Boolean);
  const subject = `New private viewing request ${b.ref}: ${b.name}`;
  if (env.demo || !env.resendKey) {
    console.log(`[concierge] email skipped (${env.demo ? "demo mode" : "no RESEND_API_KEY"}): ${subject}`);
    return { sent: false, reason: env.demo ? "demo" : "unconfigured" };
  }
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${env.resendKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from: env.mailFrom, to: [env.mailTo], subject, text: lines.join("\n") }),
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) {
      console.error("[concierge] Resend refused the message:", res.status);
      return { sent: false, reason: `resend_${res.status}` };
    }
    return { sent: true };
  } catch (e) {
    console.error("[concierge] email failed:", e instanceof Error ? e.message : e);
    return { sent: false, reason: "network" };
  }
}
