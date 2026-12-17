"use client";

import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";
import { BookingWizard } from "@/components/booking/booking-wizard";
import { Sheet } from "@/components/sheet";
import type { BookingMode, Occasion } from "@/lib/types";

export interface BookingIntent {
  /** Pieces to pre-attach, for example the SKU of the piece being viewed. */
  skus?: string[];
  mode?: BookingMode;
  occasion?: Occasion;
}

interface BookingApi {
  openBooking: (intent?: BookingIntent) => void;
  closeBooking: () => void;
}

const BookingContext = createContext<BookingApi | null>(null);

export function BookingProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<{ open: boolean; intent: BookingIntent; nonce: number }>({
    open: false,
    intent: {},
    nonce: 0,
  });

  const openBooking = useCallback(
    (intent: BookingIntent = {}) => setState((s) => ({ open: true, intent, nonce: s.nonce + 1 })),
    [],
  );
  const closeBooking = useCallback(() => setState((s) => ({ ...s, open: false })), []);
  const api = useMemo(() => ({ openBooking, closeBooking }), [openBooking, closeBooking]);

  return (
    <BookingContext.Provider value={api}>
      {children}
      <Sheet open={state.open} onClose={closeBooking} label="Book a private viewing" panelClassName="max-w-[36rem]">
        <BookingWizard key={state.nonce} intent={state.intent} onClose={closeBooking} />
      </Sheet>
    </BookingContext.Provider>
  );
}

export function useBooking(): BookingApi {
  const ctx = useContext(BookingContext);
  if (!ctx) throw new Error("useBooking must be used inside <BookingProvider>");
  return ctx;
}
