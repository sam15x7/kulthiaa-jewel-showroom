"use client";

import type { ReactNode } from "react";
import { useBooking, type BookingIntent } from "@/components/booking/booking-provider";

/** Opens the private-viewing drawer. `intent` pre-fills the SKU, format or occasion. */
export function BookButton({
  intent,
  className,
  children,
}: {
  intent?: BookingIntent;
  className?: string;
  children: ReactNode;
}) {
  const { openBooking } = useBooking();
  return (
    <button type="button" className={className} onClick={() => openBooking(intent)}>
      {children}
    </button>
  );
}
