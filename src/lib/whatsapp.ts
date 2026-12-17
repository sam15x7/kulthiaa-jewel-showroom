import { formatINR } from "./format";
import { SITE } from "./site";
import { formatDayLong, formatTime12, localEquivalent, zoneLabel } from "./time";
import type { Booking, KarigarOrder, KarigarStage, Product } from "./types";

/**
 * Build a click-to-chat link. With a phone number it opens that chat; with `null`
 * WhatsApp asks the user to pick a contact, which is what the admin demo uses so
 * that sample client numbers are never messaged by accident.
 */
export function waLink(text: string, phone: string | null = SITE.whatsapp): string {
  const base = phone ? `https://wa.me/${phone}` : "https://wa.me/";
  return `${base}?text=${encodeURIComponent(text)}`;
}

export function productInquiryText(p: Pick<Product, "name" | "sku" | "price">): string {
  return `Namaste Kulthiaa Jewel, I would like to enquire about the ${p.name} (SKU ${p.sku}), listed at ${formatINR(
    p.price,
  )}. Could you share details and availability?`;
}

export function productInquiryLink(p: Pick<Product, "name" | "sku" | "price">): string {
  return waLink(productInquiryText(p));
}

export function bookingRequestText(b: Booking): string {
  const where = b.mode === "showroom" ? "at the Pretoria Street showroom" : "on a WhatsApp video call";
  const lines = [
    `Namaste Kulthiaa Jewel, this is ${b.name}. I have requested a private viewing ${where} (ref ${b.ref}).`,
    `${formatDayLong(b.date)}, ${formatTime12(b.time)} IST.`,
  ];
  if (b.mode === "video" && b.clientZone) {
    const local = localEquivalent(b.date, b.time, b.clientZone);
    lines.push(`That is ${local.time}${local.dayLabel ? ` (${local.dayLabel})` : ""} in ${zoneLabel(b.clientZone)}.`);
  }
  if (b.skus.length) lines.push(`Pieces I would like to see: ${b.skus.join(", ")}.`);
  lines.push(`Occasion: ${b.occasion}.`);
  return lines.join("\n");
}

export function bookingConfirmationText(b: Booking): string {
  const first = b.name.split(" ")[0];
  const where =
    b.mode === "showroom"
      ? "We look forward to welcoming you at Ground Floor, 3 Pretoria Street, Elgin."
      : "We will call you on this number over WhatsApp video at the time below.";
  return [
    `Namaste ${first}, your private viewing with Kulthiaa Jewel is confirmed (ref ${b.ref}).`,
    `${formatDayLong(b.date)}, ${formatTime12(b.time)} IST.`,
    where,
  ].join("\n");
}

const STAGE_LINES: Record<KarigarStage, string> = {
  "Design Approved":
    "Your design has been approved and your order is now on our books. We will message you at every stage.",
  "Materials Issued":
    "The gold and stones for your piece have been issued to our karigar and work is about to begin.",
  "Karigar Setting": "Your piece is now with our karigar for setting. This is the stage where it comes to life.",
  "IGI/Hallmarking":
    "Your piece has gone for certification and hallmarking. We will share the certificate details with you once they are back.",
  "Ready for Trial":
    "Your piece is ready for trial. Tell us a day that suits you, and we will keep the showroom or a video call ready.",
  Delivered:
    "Your piece has been delivered. Thank you for trusting us with it. The certificate and hallmark details are with your invoice.",
};

export function orderStatusText(order: KarigarOrder, stage: KarigarStage = order.stage): string {
  const first = order.client.split(" ")[0];
  return [
    `Namaste ${first}, an update on your order ${order.ref}: ${order.piece}.`,
    `Status: ${stage}.`,
    STAGE_LINES[stage],
    "With warm regards, Kulthiaa Jewel, Pretoria Street.",
  ].join("\n\n");
}

export function shortlistInquiryText(items: Array<Pick<Product, "name" | "sku" | "price">>): string {
  const lines = items.map((p) => `${p.sku}, ${p.name}, ${formatINR(p.price)}`);
  return `Namaste Kulthiaa Jewel, I would like to enquire about these pieces:\n${lines.join("\n")}\nCould you share details and availability?`;
}

/**
 * A client's phone number as wa.me digits, or null when it is a sample row or too short to be real.
 * Ten digits are taken to be an Indian mobile number.
 */
export function clientWaNumber(phone: string, sample?: boolean): string | null {
  if (sample) return null;
  const digits = phone.replace(/\D/g, "").replace(/^0+/, "");
  if (digits.length === 10) return `91${digits}`;
  if (digits.length >= 11 && digits.length <= 15) return digits;
  return null;
}
