import { makeId } from "./bookings";
import { createPersistedStore, usePersisted } from "./persisted-store";
import { PRODUCT_BY_SKU } from "./products";
import { addDaysISO, istTodayISO } from "./time";
import { KARIGAR_STAGES, type KarigarOrder, type KarigarStage } from "./types";

const EMPTY: KarigarOrder[] = [];

export const ordersStore = createPersistedStore<KarigarOrder[]>({
  key: "kj.orders",
  version: 1,
  empty: EMPTY,
  seed: seedOrders,
});

export function useOrders(): KarigarOrder[] {
  return usePersisted(ordersStore);
}

export function nextStage(stage: KarigarStage): KarigarStage | null {
  const i = KARIGAR_STAGES.indexOf(stage);
  return i >= 0 && i < KARIGAR_STAGES.length - 1 ? KARIGAR_STAGES[i + 1] : null;
}

function logEntry(text: string) {
  return { at: new Date().toISOString(), text };
}

export function moveOrder(id: string, stage: KarigarStage) {
  ordersStore.set((list) =>
    list.map((o) =>
      o.id === id && o.stage !== stage ? { ...o, stage, log: [...o.log, logEntry(`Moved to ${stage}`)] } : o,
    ),
  );
}

export function advanceOrder(id: string) {
  const order = ordersStore.getSnapshot().find((o) => o.id === id);
  const next = order ? nextStage(order.stage) : null;
  if (order && next) moveOrder(id, next);
}

export function noteWhatsAppUpdate(id: string, stage: KarigarStage) {
  ordersStore.set((list) =>
    list.map((o) =>
      o.id === id ? { ...o, log: [...o.log, logEntry(`WhatsApp status update for "${stage}" prepared for the client`)] } : o,
    ),
  );
}

export interface NewOrder {
  client: string;
  city: string;
  piece: string;
  sku?: string;
  karigar: string;
  due: string;
  occasionDate?: string;
  notes?: string;
}

export function addOrder(input: NewOrder) {
  const ref = `BO-${String(2400 + ordersStore.getSnapshot().length + 1)}`;
  const order: KarigarOrder = {
    ...input,
    id: makeId(),
    ref,
    stage: "Design Approved",
    log: [logEntry("Order created, design approved")],
  };
  ordersStore.set((list) => [order, ...list]);
}

export function resetOrders() {
  ordersStore.reset();
}

/* ---------- Seeds: fictional clients, flagged as sample ---------- */

function seedOrders(): KarigarOrder[] {
  const today = istTodayISO();
  /** A catalogue piece a commission is based on. Dropped quietly if the catalogue no longer has it. */
  const ref = (s: string) => PRODUCT_BY_SKU.get(s)?.sku;
  const day = (n: number) => addDaysISO(today, n);

  const rows: Array<Omit<KarigarOrder, "id" | "ref" | "log" | "sample">> = [
    {
      client: "Ananya M.",
      city: "Kolkata",
      piece: "Diamond bridal necklace with earrings and maang tikka, after N-2557",
      sku: ref("N-2557"),
      stage: "Karigar Setting",
      karigar: "Bablu",
      due: day(16),
      occasionDate: day(34),
      notes: "Emerald drops requested on the necklace. Client will bring her lehenga swatch for the trial.",
    },
    {
      client: "Priyanka B.",
      city: "London",
      piece: "Diamond solitaire pendant, made to a family sketch",
      stage: "IGI/Hallmarking",
      karigar: "Sanjay",
      due: day(6),
      notes: "Viewing and trial planned over WhatsApp video. Courier to the UK once approved.",
    },
    {
      client: "Meghna D.",
      city: "Kolkata",
      piece: "Kundan choker with matching jhumkas",
      stage: "Materials Issued",
      karigar: "Rafique",
      due: day(24),
      occasionDate: day(45),
    },
    {
      client: "Tanvi R.",
      city: "Mumbai",
      piece: "Three-layer gold haar for the mother of the bride",
      stage: "Design Approved",
      karigar: "Haran",
      due: day(35),
      occasionDate: day(60),
      notes: "Gold weight to be confirmed against the sketch before materials are issued.",
    },
    {
      client: "Ishita S.",
      city: "Singapore",
      piece: "Diamond bracelet after B-0002, in a custom length",
      sku: ref("B-0002"),
      stage: "Ready for Trial",
      karigar: "Mintu",
      due: day(3),
      notes: "Trial on video call, then insured courier.",
    },
    {
      client: "Aarushi K.",
      city: "Kolkata",
      piece: "Signature bridal set after N-2682: necklace, earrings and bangles",
      sku: ref("N-2682"),
      stage: "Karigar Setting",
      karigar: "Sanjay",
      due: day(11),
      occasionDate: day(28),
    },
    {
      client: "Debjani C.",
      city: "Kolkata",
      piece: "Polki earrings, redesigned from family pieces",
      stage: "Delivered",
      karigar: "Bablu",
      due: day(-4),
      notes: "Old stones reused. Client collected in person.",
    },
  ];

  const hoursAgo = (n: number) => new Date(Date.now() - n * 3_600_000).toISOString();

  return rows.map((row, i) => {
    const reached = KARIGAR_STAGES.indexOf(row.stage);
    const log = KARIGAR_STAGES.slice(0, reached + 1).map((stage, s) => ({
      at: hoursAgo((reached - s + 1) * 52 + i * 5),
      text: s === 0 ? "Order created, design approved" : `Moved to ${stage}`,
    }));
    return { ...row, id: `sample-order-${i + 1}`, ref: `BO-${2400 + i + 1}`, sample: true, log };
  });
}
