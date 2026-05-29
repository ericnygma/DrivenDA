import type { TripLike, TripStatus } from "@driven/shared";

export type Driver = {
  id: string;
  name: string;
  phone: string;
  langs: string;
  rating: number;
  status: "on_duty" | "available" | "off_duty";
  vehicleId: string | null;
  vehicle: string;
  shift: string;
  docs: "ok" | "expiring";
  trips30: number;
};

export type Client = {
  id: string;
  name: string;
  phone: string;
  type: "VIP" | "CORPORATE" | "INDIVIDUAL";
  preferredDriverId: string | null;
  billing: string;
  nextTrip: string;
  trips30: number;
  ytd: string;
  owes?: string;
};

export type NotificationItem = {
  id: string;
  severity: "quiet" | "loud" | "system";
  tone: "amber" | "red" | "green" | "teal";
  title: string;
  detail: string;
  age: string;
  read: boolean;
  action?: string;
};

export type Ride = TripLike & {
  time: string;
  route: string;
  clientName: string;
  driverName: string | null;
  vehicleLabel: string | null;
  tag: "XFER" | "HOUR" | "WAIT";
  estimatedMinutes: number;
  fareQuoted: number;
  flight?: string;
  notes?: string;
  conflict?: boolean;
};

export const drivers: Driver[] = [
  { id: "driver-hollis", name: "E. Hollis", phone: "+44 7700 900 010", langs: "EN · FR", rating: 4.9, status: "on_duty", vehicleId: "vehicle-kx72", vehicle: "KX72 NRO", shift: "06:00-18:00", docs: "ok", trips30: 18 },
  { id: "driver-patel", name: "M. Patel", phone: "+44 7700 900 011", langs: "EN · HI", rating: 4.8, status: "on_duty", vehicleId: "vehicle-lf21", vehicle: "LF21 BFP", shift: "08:00-20:00", docs: "ok", trips30: 14 },
  { id: "driver-rivera", name: "S. Rivera", phone: "+44 7700 900 012", langs: "EN · ES", rating: 4.7, status: "available", vehicleId: "vehicle-gh09", vehicle: "GH09 TAR", shift: "09:00-17:00", docs: "ok", trips30: 11 },
  { id: "driver-sato", name: "K. Sato", phone: "+44 7700 900 013", langs: "EN · JA", rating: 5.0, status: "on_duty", vehicleId: "vehicle-kx72", vehicle: "KX72 NRO", shift: "11:00-23:00", docs: "ok", trips30: 22 },
  { id: "driver-duval", name: "C. Duval", phone: "+44 7700 900 014", langs: "EN · FR · IT", rating: 4.9, status: "on_duty", vehicleId: "vehicle-lf21", vehicle: "LF21 BFP", shift: "15:00-23:00", docs: "expiring", trips30: 16 },
  { id: "driver-koh", name: "A. Koh", phone: "+44 7700 900 015", langs: "EN · ZH", rating: 4.8, status: "off_duty", vehicleId: null, vehicle: "—", shift: "OFF", docs: "ok", trips30: 12 }
];

export const clients: Client[] = [
  { id: "client-ashworth", name: "Mrs. Ashworth", phone: "+44 7700 900 014", type: "VIP", preferredDriverId: "driver-hollis", billing: "Account · Net 30", nextTrip: "Today 16:00", trips30: 9, ytd: "£42K" },
  { id: "client-vance", name: "Mr. Vance", phone: "+44 7700 900 015", type: "CORPORATE", preferredDriverId: "driver-patel", billing: "Account · Net 30", nextTrip: "Today 14:00", trips30: 7, ytd: "£38K" },
  { id: "client-ito", name: "Mr. Ito", phone: "+44 7700 900 016", type: "INDIVIDUAL", preferredDriverId: null, billing: "Card · on-trip", nextTrip: "Today 11:00", trips30: 2, ytd: "£4.2K" },
  { id: "client-marwan", name: "Mr. Marwan", phone: "+44 7700 900 017", type: "VIP", preferredDriverId: "driver-sato", billing: "Account · Net 30", nextTrip: "Today 12:30", trips30: 6, ytd: "£29K", owes: "£4.2K" },
  { id: "client-okonjo", name: "M. Okonjo", phone: "+44 7700 900 018", type: "INDIVIDUAL", preferredDriverId: "driver-rivera", billing: "Card · on-trip", nextTrip: "Tue 09:00", trips30: 3, ytd: "£8.1K" }
];

export const rides: Ride[] = [
  ride("0429", "08:30", "Holland Park W11", "Heathrow T5", "client-ashworth", "Mrs. Ashworth", "driver-hollis", "E. Hollis", "vehicle-kx72", "KX72", "picked_up", "XFER", 64, 178),
  ride("0430", "09:45", "Belgravia SW1", "Mayfair W1", "client-vance", "Mr. Vance", "driver-patel", "M. Patel", "vehicle-lf21", "LF21", "arrived", "XFER", 35, 85),
  ride("0431", "10:15", "Mayfair · The Connaught", "St. Pancras Intl", "client-vance", "Mr. Vance", null, null, "vehicle-kx72", "KX72", "pending_assign", "XFER", 42, 96),
  { ...ride("0432", "11:00", "Chelsea SW3", "Heathrow T2", "client-ito", "Mr. Ito", null, null, "vehicle-lf21", "LF21", "pending_assign", "XFER", 55, 165), conflict: true, flight: "NH 0212 → HND 13:45", notes: "Quiet ride. Construction on Sloane Avenue." },
  ride("0433", "12:30", "Marylebone W1", "Bond Street (4h)", "client-marwan", "Mr. Marwan", "driver-sato", "K. Sato", "vehicle-gh09", "GH09", "sent", "HOUR", 240, 420),
  ride("0434", "14:00", "St. Pancras Intl", "The Connaught", "client-vance", "Mr. Vance", null, null, "vehicle-kx72", "KX72", "pending_assign", "XFER", 36, 90),
  ride("0435", "15:20", "Hampstead NW3", "King's Cross", "client-okonjo", "M. Okonjo", "driver-rivera", "S. Rivera", "vehicle-gh09", "GH09", "accepted", "XFER", 48, 115),
  ride("0436", "16:00", "Notting Hill W11", "Heathrow T3", "client-ashworth", "Mrs. Ashworth", "driver-patel", "M. Patel", "vehicle-lf21", "LF21", "sent", "XFER", 70, 188)
];

export const notifications: NotificationItem[] = [
  { id: "n1", severity: "quiet", tone: "amber", title: "E. Hollis accepted #0432", detail: "11:00 Chelsea → Heathrow T2 · Ito", age: "JUST NOW", read: false },
  { id: "n2", severity: "loud", tone: "red", title: "K. Sato declined #0433", detail: "12:30 Marylebone hourly · Reason: family emergency", age: "2 MIN", read: false, action: "REASSIGN" },
  { id: "n3", severity: "quiet", tone: "green", title: "M. Patel completed #0429", detail: "Holland Park → Heathrow T5 · £178", age: "9 MIN", read: false },
  { id: "n4", severity: "loud", tone: "red", title: "No-show flagged #0437", detail: "Driver waited 12m at Knightsbridge", age: "15 MIN", read: true, action: "RESOLVE" },
  { id: "n5", severity: "system", tone: "teal", title: "Geofence warning #0435", detail: "Arrived tapped 620m from pickup. Soft-check only.", age: "41 MIN", read: true }
];

function ride(
  shortId: string,
  time: string,
  pickupAddr: string,
  dropAddr: string,
  clientId: string,
  clientName: string,
  driverId: string | null,
  driverName: string | null,
  vehicleId: string | null,
  vehicleLabel: string | null,
  status: TripStatus,
  tag: Ride["tag"],
  estimatedMinutes: number,
  fareQuoted: number
): Ride {
  return {
    id: `trip-${shortId}`,
    shortId,
    time,
    route: `${pickupAddr} → ${dropAddr}`,
    status,
    clientId,
    clientName,
    driverId,
    driverName,
    vehicleId,
    vehicleLabel,
    scheduledAt: `2026-05-08T${time}:00.000Z`,
    pickupAddr,
    dropAddr,
    service: tag === "HOUR" ? "hourly" : "transfer",
    pax: shortId === "0432" ? 1 : 2,
    tag,
    estimatedMinutes,
    fareQuoted,
    declineCount: 0
  };
}
