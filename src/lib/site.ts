/**
 * Business facts supplied in the brief. Anything marked INDICATIVE is a working
 * assumption for the concept and must be confirmed with the showroom before launch.
 */
export const SITE = {
  legalName: "Kulthiaa Jewel Pvt Ltd",
  name: "Kulthiaa Jewel",
  address: {
    line1: "Ground Floor, 3 Pretoria Street",
    line2: "Opposite Gyan Manch, Elgin",
    city: "Kolkata",
    pin: "700071",
    country: "India",
  },
  phones: [
    { label: "Showroom", display: "+91 33 4064 7725", tel: "+913340647725" },
    { label: "Mobile and WhatsApp", display: "+91 98301 17725", tel: "+919830117725" },
  ],
  email: "info@kulthiaajewel.com",
  /** wa.me format: country code + number, digits only. */
  whatsapp: "919830117725",
  mapsQuery: "Kulthiaa Jewel, 3 Pretoria Street, Elgin, Kolkata 700071",
  officialSite: "https://kulthiaajewel.com/",
} as const;

export const MAPS_DIRECTIONS_URL = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
  SITE.mapsQuery,
)}`;

export const MAPS_EMBED_URL = `https://www.google.com/maps?q=${encodeURIComponent(SITE.mapsQuery)}&output=embed`;

/**
 * Viewing hours used by the booking scheduler. The Google Maps listing publishes
 * "11 AM to 8 PM" (for Thursday, the only day it shows); that is the one fact here.
 * Monday to Saturday as the open days, and Sunday closed, are an INDICATIVE assumption
 * to confirm with the showroom. Weekday numbers follow JS: 0 = Sunday ... 6 = Saturday.
 */
export const VIEWING_HOURS = {
  showroomDays: [1, 2, 3, 4, 5, 6],
  showroomSlots: ["11:00", "12:00", "13:00", "14:00", "15:00", "16:00", "17:00", "18:00", "19:00"],
  /** Wider window so clients in the UK, Gulf, Singapore and the US can find a sociable hour. */
  videoSlots: [
    "10:00",
    "11:00",
    "12:00",
    "13:00",
    "14:00",
    "15:00",
    "16:00",
    "17:00",
    "18:00",
    "19:00",
    "20:00",
    "21:00",
  ],
  summary: "Monday to Saturday, 11 am to 8 pm",
} as const;

export const SHOWROOM_TZ = "Asia/Kolkata";
