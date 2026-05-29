"use client";

import { useMemo, useState } from "react";
import {
  AlertTriangle,
  Bell,
  ChevronRight,
  MessageSquare,
  Plus,
  Search,
  Send,
} from "lucide-react";
import { applyTransition, detectVehicleConflicts, type TripEvent, type TripStatus } from "@driven/shared";
import { clsx } from "@driven/ui";
import { clients, drivers, notifications as seedNotifications, rides as seedRides, type Client, type Driver, type NotificationItem, type Ride } from "../lib/seed";

type Drawer = "create" | "driver-picker" | "ride-detail" | "inbox" | null;
type Directory = "rides" | "drivers" | "clients" | "driver-record" | "client-record";
type TopNavSection = "rides" | "drivers" | "clients";

export function DispatcherConsole() {
  const [activeNav, setActiveNav] = useState<Directory>("rides");
  const [selectedDriverId, setSelectedDriverId] = useState("driver-hollis");
  const [selectedClientId, setSelectedClientId] = useState("client-ashworth");
  const [rides, setRides] = useState<Ride[]>(seedRides);
  const [notifications, setNotifications] = useState<NotificationItem[]>(seedNotifications);
  const [drawer, setDrawer] = useState<Drawer>(null);
  const [selectedRideId, setSelectedRideId] = useState("trip-0432");
  const [draft, setDraft] = useState({
    clientId: "client-ashworth",
    pickupAddr: "The Residence, Holland Park W11",
    dropAddr: "Heathrow Airport · Terminal 5 Departures",
    scheduledAt: "2026-05-08T13:30:00.000Z",
    time: "13:30",
    pax: 2,
    service: "transfer" as const,
    flight: "BA 0287 · JFK 16:45",
    notes: "Meet and greet. Service entrance on Norland.",
    vehicleId: "vehicle-kx72",
    driverId: "driver-hollis"
  });

  const selectedRide = rides.find((ride) => ride.id === selectedRideId) ?? rides[0];
  const conflicts = useMemo(
    () =>
      detectVehicleConflicts(
        rides.map((ride) => ({
          id: ride.shortId,
          vehicleId: ride.vehicleId,
          driverId: ride.driverId,
          scheduledAt: ride.scheduledAt,
          estimatedMinutes: ride.estimatedMinutes,
          status: ride.status
        })),
        { vehicleId: draft.vehicleId, scheduledAt: draft.scheduledAt, estimatedMinutes: 70 }
      ),
    [draft.scheduledAt, draft.vehicleId, rides]
  );

  function addNotification(item: Omit<NotificationItem, "id" | "age" | "read">) {
    setNotifications((items) => [
      { ...item, id: `n-${Date.now()}`, age: "JUST NOW", read: false },
      ...items
    ]);
  }

  function saveDraft() {
    const client = clients.find((item) => item.id === draft.clientId) ?? clients[0]!;
    const driver = drivers.find((item) => item.id === draft.driverId) ?? null;
    const ride: Ride = {
      id: `trip-${Date.now()}`,
      shortId: String(440 + rides.length),
      time: draft.time,
      route: `${draft.pickupAddr} → ${draft.dropAddr}`,
      status: draft.driverId ? "sent" : "pending_assign",
      clientId: draft.clientId,
      clientName: client.name,
      driverId: draft.driverId,
      driverName: driver?.name ?? null,
      vehicleId: draft.vehicleId,
      vehicleLabel: driver?.vehicle ?? "KX72",
      scheduledAt: draft.scheduledAt,
      pickupAddr: draft.pickupAddr,
      dropAddr: draft.dropAddr,
      service: draft.service,
      pax: draft.pax,
      tag: "XFER",
      estimatedMinutes: 70,
      fareQuoted: 188,
      flight: draft.flight,
      notes: draft.notes,
      declineCount: 0,
      sentAt: draft.driverId ? new Date().toISOString() : null,
      conflict: conflicts.length > 0
    };
    setRides((items) => [ride, ...items]);
    setSelectedRideId(ride.id);
    setDrawer("ride-detail");
    addNotification({
      severity: conflicts.length ? "loud" : "quiet",
      tone: conflicts.length ? "red" : "amber",
      title: conflicts.length ? `Conflict detected #${ride.shortId}` : `Ride sent #${ride.shortId}`,
      detail: conflicts.length ? `Vehicle overlaps with ${conflicts.join(", ")}` : `${client.name} · ${draft.time} · ${driver?.name ?? "pending"}`,
      action: conflicts.length ? "RESOLVE" : undefined
    });
  }

  function assignDriver(rideId: string, driver: Driver) {
    setRides((items) =>
      items.map((ride) =>
        ride.id === rideId
          ? {
              ...ride,
              driverId: driver.id,
              driverName: driver.name,
              vehicleId: driver.vehicleId,
              vehicleLabel: driver.vehicle,
              status: "sent",
              sentAt: new Date().toISOString()
            }
          : ride
      )
    );
    setDrawer("ride-detail");
    addNotification({
      severity: "quiet",
      tone: "amber",
      title: `${driver.name} assigned #${selectedRide?.shortId}`,
      detail: "Expo push queued · SMS fallback scheduled at 60s"
    });
  }

  function overrideRide(to: TripStatus, reason: string) {
    if (!selectedRide) return;
    const result = applyTransition(selectedRide, {
      actorId: "dispatcher-ramsey",
      actorRole: "dispatcher",
      to,
      override: true,
      reason,
      now: new Date().toISOString()
    });
    setRides((items) =>
      items.map((ride) => (ride.id === selectedRide.id ? { ...ride, ...result.trip } : ride))
    );
    addNotification({
      severity: "loud",
      tone: to === "cancelled" ? "red" : "amber",
      title: `Override applied #${selectedRide.shortId}`,
      detail: `${selectedRide.status.toUpperCase()} → ${to.toUpperCase()} · ${reason}`,
      action: "AUDIT"
    });
  }

  return (
    <main className="console">
      <TopNav active={topNavSection(activeNav)} unread={notifications.filter((item) => !item.read).length} onNav={setActiveNav} onInbox={() => setDrawer("inbox")} />
      {activeNav === "rides" && (
        <RidesView
          rides={rides}
          onCreate={() => setDrawer("create")}
          onOpen={(ride) => {
            setSelectedRideId(ride.id);
            setDrawer("ride-detail");
          }}
        />
      )}
      {activeNav === "drivers" && <DriverDirectory drivers={drivers} onOpen={(driver) => { setSelectedDriverId(driver.id); setActiveNav("driver-record"); }} />}
      {activeNav === "clients" && <ClientDirectory clients={clients} onOpen={(client) => { setSelectedClientId(client.id); setActiveNav("client-record"); }} />}
      {activeNav === "driver-record" && <DriverRecord driver={drivers.find((driver) => driver.id === selectedDriverId) ?? drivers[0]!} onBack={() => setActiveNav("drivers")} onAssign={() => setDrawer("create")} />}
      {activeNav === "client-record" && <ClientRecord client={clients.find((client) => client.id === selectedClientId) ?? clients[0]!} onBack={() => setActiveNav("clients")} onBook={() => setDrawer("create")} />}
      <ToastStack notifications={notifications.slice(0, 3)} />

      {drawer === "create" && (
        <CreateDrawer
          draft={draft}
          setDraft={setDraft}
          conflicts={conflicts}
          onClose={() => setDrawer(null)}
          onPickDriver={() => setDrawer("driver-picker")}
          onSave={saveDraft}
        />
      )}
      {drawer === "driver-picker" && selectedRide && (
        <DriverPicker
          ride={selectedRide}
          drivers={drivers}
          onClose={() => setDrawer("create")}
          onAssign={(driver) => assignDriver(selectedRide.id, driver)}
        />
      )}
      {drawer === "ride-detail" && selectedRide && (
        <RideDetail ride={selectedRide} events={eventSeed(selectedRide)} onClose={() => setDrawer(null)} onOverride={overrideRide} />
      )}
      {drawer === "inbox" && (
        <Inbox notifications={notifications} onClose={() => setDrawer(null)} onMarkAll={() => setNotifications((items) => items.map((item) => ({ ...item, read: true })))} />
      )}
    </main>
  );
}

function topNavSection(active: Directory): TopNavSection {
  if (active === "driver-record") return "drivers";
  if (active === "client-record") return "clients";
  return active;
}

function TopNav({ active, unread, onNav, onInbox }: { active: TopNavSection; unread: number; onNav: (nav: TopNavSection) => void; onInbox: () => void }) {
  return (
    <header className="top-nav">
      <div className="brand"><span>D</span><b>DRIVEN</b></div>
      {(["rides", "drivers", "clients"] as TopNavSection[]).map((item) => (
        <button key={item} className={clsx("nav-pill", active === item && "is-active")} onClick={() => onNav(item)}>
          {item}
          {item === "rides" && <em>12</em>}
        </button>
      ))}
      <div className="nav-spacer" />
      <button className="command">⌘K · ACTIONS</button>
      <button className="bell" onClick={onInbox} aria-label="Open notification inbox">
        <Bell size={15} />
        {unread > 0 && <span>{unread}</span>}
      </button>
      <Avatar name="JR" />
    </header>
  );
}

function RidesView({ rides, onCreate, onOpen }: { rides: Ride[]; onCreate: () => void; onOpen: (ride: Ride) => void }) {
  return (
    <section className="page">
      <PageHeader title="Rides" kicker="DISPATCH · FRI 08 MAY · 12 RIDES">
        <ViewToggle />
        <Button tone="ghost">EXPORT</Button>
        <Button tone="primary" onClick={onCreate}><Plus size={14} /> NEW RIDE</Button>
      </PageHeader>
      <FilterRow />
      <TableHeader />
      <div className="table-body">
        {rides.map((ride) => (
          <button key={ride.id} className={clsx("ride-row", ride.conflict && "has-conflict")} onClick={() => onOpen(ride)}>
            <span className="mono strong">{ride.time}</span>
            <span>
              <b>{ride.pickupAddr}</b>
              <small>{ride.dropAddr}</small>
            </span>
            <span>{ride.clientName}</span>
            <span>{ride.driverName ?? "Unassigned"}</span>
            <span className="mono">{ride.vehicleLabel ?? "—"}</span>
            <StatusChip status={ride.status} />
            <span className="mono fare">£{ride.fareQuoted}</span>
            <ChevronRight size={16} />
          </button>
        ))}
      </div>
    </section>
  );
}

function PageHeader({ title, kicker, children }: { title: string; kicker: string; children: React.ReactNode }) {
  return (
    <div className="page-header">
      <div><Label>{kicker}</Label><h1>{title}</h1></div>
      <div className="header-actions">{children}</div>
    </div>
  );
}

function FilterRow() {
  const filters = [["Today", 12], ["This week", 47], ["Pending assign", 4], ["Active", 2], ["Conflicts", 1], ["Cancelled", 0]];
  return (
    <div className="filters">
      {filters.map(([label, count], index) => <button key={label} className={clsx("filter", index === 0 && "is-active", label === "Conflicts" && "is-alert")}>{label}<span>{count}</span></button>)}
      <div className="filter-spacer" />
      <button className="filter">DATE · FRI 08.05.26</button>
      <button className="filter">DRIVER · ALL</button>
      <button className="filter">CLIENT · ALL</button>
    </div>
  );
}

function TableHeader() {
  return (
    <div className="table-header">
      <span>TIME</span><span>ROUTE</span><span>CLIENT</span><span>DRIVER</span><span>VEHICLE</span><span>STATUS</span><span>FARE</span><span />
    </div>
  );
}

function CreateDrawer({ draft, setDraft, conflicts, onClose, onPickDriver, onSave }: {
  draft: {
    clientId: string;
    pickupAddr: string;
    dropAddr: string;
    scheduledAt: string;
    time: string;
    pax: number;
    service: "transfer";
    flight: string;
    notes: string;
    vehicleId: string;
    driverId: string;
  };
  setDraft: React.Dispatch<React.SetStateAction<{
    clientId: string;
    pickupAddr: string;
    dropAddr: string;
    scheduledAt: string;
    time: string;
    pax: number;
    service: "transfer";
    flight: string;
    notes: string;
    vehicleId: string;
    driverId: string;
  }>>;
  conflicts: string[];
  onClose: () => void;
  onPickDriver: () => void;
  onSave: () => void;
}) {
  const client = clients.find((item) => item.id === draft.clientId) ?? clients[0]!;
  const driver = drivers.find((item) => item.id === draft.driverId);
  return (
    <Drawer width={560} onClose={onClose} title="Compose" kicker="NEW TRIP · DRAFT · UNSAVED">
      <div className="drawer-body">
        <Field label="CLIENT" value={`${client.name} · ${client.phone}`} />
        <Field label="FROM" value={draft.pickupAddr} onChange={(value) => setDraft((d) => ({ ...d, pickupAddr: value }))} />
        <Field label="TO" value={draft.dropAddr} onChange={(value) => setDraft((d) => ({ ...d, dropAddr: value }))} />
        <div className="grid3">
          <Field label="DATE" value="Fri 08 May 2026" />
          <Field label="PICKUP" value={draft.time} onChange={(value) => setDraft((d) => ({ ...d, time: value, scheduledAt: `2026-05-08T${value}:00.000Z` }))} mono />
          <Field label="PAX" value={String(draft.pax)} onChange={(value) => setDraft((d) => ({ ...d, pax: Number(value) || 1 }))} mono />
        </div>
        <div className="wait-return">
          <Label color="amber">TRIP SHAPE · V1 NO MULTI-STOP</Label>
          <b>Wait & return</b>
          <small>Treated as one trip, same driver, same vehicle, same invoice.</small>
        </div>
        <Field label="FLIGHT" value={draft.flight} onChange={(value) => setDraft((d) => ({ ...d, flight: value }))} mono />
        <Field label="NOTES" value={draft.notes} onChange={(value) => setDraft((d) => ({ ...d, notes: value }))} textarea />
        <div className={clsx("assign-card", conflicts.length > 0 && "has-conflict")}>
          <div>
            <Label color={conflicts.length ? "red" : "amber"}>{conflicts.length ? "CONFLICT DETECTED" : "ASSIGNMENT"}</Label>
            <b>{driver ? `${driver.name} · ${driver.vehicle}` : "No driver selected"}</b>
            <small>{conflicts.length ? `Overlaps with ride ${conflicts.join(", ")}` : "Push + SMS fallback will start when saved."}</small>
          </div>
          <Button tone={conflicts.length ? "danger" : "secondary"} onClick={onPickDriver}>PICK DRIVER</Button>
        </div>
      </div>
      <div className="drawer-footer">
        <Button tone="ghost" onClick={onClose}>DISCARD</Button>
        <Button tone="primary" onClick={onSave}>SAVE & SEND</Button>
      </div>
    </Drawer>
  );
}

function DriverPicker({ ride, drivers, onClose, onAssign }: { ride: Ride; drivers: Driver[]; onClose: () => void; onAssign: (driver: Driver) => void }) {
  return (
    <Drawer width={520} onClose={onClose} title="Driver picker" kicker={`ASSIGN · #${ride.shortId}`}>
      <div className="drawer-body">
        {drivers.map((driver) => {
          const conflict = driver.vehicleId === ride.vehicleId && driver.id !== ride.driverId;
          return (
            <button key={driver.id} className={clsx("driver-option", conflict && "has-conflict")} onClick={() => onAssign(driver)}>
              <Avatar name={driver.name} />
              <span><b>{driver.name}</b><small>{driver.langs} · {driver.vehicle} · ★ {driver.rating}</small></span>
              <StatusChip status={conflict ? "cancelled" : driver.status === "off_duty" ? "pending_assign" : "accepted"} label={conflict ? "CONFLICT" : driver.status.replace("_", " ")} />
            </button>
          );
        })}
      </div>
    </Drawer>
  );
}

function RideDetail({ ride, events, onClose, onOverride }: { ride: Ride; events: TripEvent[]; onClose: () => void; onOverride: (to: TripStatus, reason: string) => void }) {
  const [tab, setTab] = useState<"details" | "override" | "audit" | "chat">("override");
  const [reason, setReason] = useState("Driver reported drop completed by SMS. Marking on their behalf.");
  const statuses: TripStatus[] = ["pending_assign", "sent", "accepted", "on_way", "arrived", "picked_up", "complete", "cancelled"];
  return (
    <Drawer width={620} onClose={onClose} title={`${ride.pickupAddr} → ${ride.dropAddr}`} kicker={`RIDE · #${ride.shortId} · ${ride.clientName}`}>
      <div className="tabs">
        {(["details", "override", "audit", "chat"] as const).map((item) => <button key={item} className={clsx(tab === item && "is-active")} onClick={() => setTab(item)}>{item}</button>)}
      </div>
      <div className="driver-live">
        <Avatar name={ride.driverName ?? "UA"} />
        <span><b>{ride.driverName ?? "Unassigned"} · {ride.vehicleLabel ?? "—"}</b><small>{ride.status.toUpperCase()} · ETA 11:52 · realtime subscribed</small></span>
        <em>● LIVE</em>
      </div>
      <div className="drawer-body">
        {tab === "details" && <RideFacts ride={ride} />}
        {tab === "override" && (
          <>
            <Label color="amber">FORCE STATUS</Label>
            <div className="status-grid">
              {statuses.map((status) => <button key={status} className={clsx(status === ride.status && "is-current")} onClick={() => setReason(`Dispatcher override to ${status}. ${reason}`)}>{status.replace("_", " ")}</button>)}
            </div>
            <div className="warning"><AlertTriangle size={18} /><span><b>OVERRIDE LOGGED · NOTIFIES DRIVER</b><small>Forcing status changes writes audit forever and pushes the driver app.</small></span></div>
            <Field label="REASON · REQUIRED" value={reason} onChange={setReason} textarea />
          </>
        )}
        {tab === "audit" && <AuditList events={events} />}
        {tab === "chat" && <ChatPanel ride={ride} />}
      </div>
      <div className="drawer-footer">
        <Button tone="danger" onClick={() => onOverride("cancelled", reason)}>CANCEL RIDE</Button>
        <Button tone="primary" onClick={() => onOverride("complete", reason)}>APPLY OVERRIDE</Button>
      </div>
    </Drawer>
  );
}

function RideFacts({ ride }: { ride: Ride }) {
  return (
    <div className="facts">
      {[
        ["Pickup", ride.pickupAddr],
        ["Drop", ride.dropAddr],
        ["Client", ride.clientName],
        ["Driver", ride.driverName ?? "Unassigned"],
        ["Flight", ride.flight ?? "—"],
        ["Fare quoted", `£${ride.fareQuoted}`]
      ].map(([label, value]) => <div key={label}><Label>{label}</Label><b>{value}</b></div>)}
    </div>
  );
}

function AuditList({ events }: { events: TripEvent[] }) {
  return (
    <div className="audit-list">
      {events.map((event) => (
        <div key={`${event.createdAt}-${event.toState}`}>
          <span>{new Date(event.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</span>
          <b>{event.event.toUpperCase()}</b>
          <small>{event.fromState} → {event.toState} · {event.reason ?? event.actorRole}</small>
        </div>
      ))}
    </div>
  );
}

function ChatPanel({ ride }: { ride: Ride }) {
  return (
    <div className="chat-panel">
      {["KX72 in bay 2. Keys with concierge.", "Got it. Heading down now.", "Picked up. Quiet rider — running smooth."].map((body, index) => (
        <div key={body} className={clsx("bubble", index % 2 === 1 && "mine")}>{body}<small>{index === 2 ? "SENT" : "READ"}</small></div>
      ))}
      <div className="chat-input"><MessageSquare size={15} />Message dispatcher…<Send size={15} /></div>
    </div>
  );
}

function DriverDirectory({ drivers, onOpen }: { drivers: Driver[]; onOpen: (driver: Driver) => void }) {
  return (
    <section className="page">
      <PageHeader title="Drivers" kicker="DIRECTORY · 12 ACTIVE · 1 OFF DUTY"><Button tone="ghost">EXPORT</Button><Button tone="primary">ADD DRIVER</Button></PageHeader>
      <DirectoryToolbar placeholder="Search by name, phone, vehicle…" filters={["ALL 13", "ON DUTY 7", "AVAILABLE 3", "DOCUMENTS DUE 1"]} />
      <div className="directory-grid driver-grid head"><span /><span>DRIVER</span><span>STATUS</span><span>VEHICLE</span><span>SHIFT TODAY</span><span>RATING</span><span>DOCS</span><span>TRIPS</span></div>
      {drivers.map((driver) => <button key={driver.id} className="directory-grid driver-grid directory-row-button" onClick={() => onOpen(driver)}><Avatar name={driver.name} /><b>{driver.name}<small>{driver.langs}</small></b><StatusChip status={driver.status === "off_duty" ? "cancelled" : "accepted"} label={driver.status.replace("_", " ")} /><span>{driver.vehicle}</span><span>{driver.shift}</span><span className="amber">★ {driver.rating}</span><span>{driver.docs === "expiring" ? "DBS · 33D" : "ALL OK"}</span><span>{driver.trips30}</span></button>)}
    </section>
  );
}

function ClientDirectory({ clients, onOpen }: { clients: Client[]; onOpen: (client: Client) => void }) {
  return (
    <section className="page">
      <PageHeader title="Clients" kicker="DIRECTORY · 142 ACTIVE · 18 VIP"><Button tone="ghost">EXPORT</Button><Button tone="primary">ADD CLIENT</Button></PageHeader>
      <DirectoryToolbar placeholder="Search by name, phone, account…" filters={["ALL 142", "VIP 18", "CORPORATE 24", "OWES 3"]} />
      <div className="directory-grid client-grid head"><span /><span>CLIENT</span><span>TYPE</span><span>PREFERRED DRIVER</span><span>BILLING</span><span>NEXT TRIP</span><span>TRIPS</span><span>YTD</span></div>
      {clients.map((client) => <button key={client.id} className="directory-grid client-grid directory-row-button" onClick={() => onOpen(client)}><Avatar name={client.name} /><b>{client.name}<small>{client.phone}</small></b><StatusChip status="accepted" label={client.type} /><span>{drivers.find((d) => d.id === client.preferredDriverId)?.name ?? "—"}</span><span>{client.billing}</span><span className="amber">{client.nextTrip}</span><span>{client.trips30}</span><span>{client.owes ?? client.ytd}</span></button>)}
    </section>
  );
}

function DriverRecord({ driver, onBack, onAssign }: { driver: Driver; onBack: () => void; onAssign: () => void }) {
  const ratings = [5, 5, 4, 5, 5, 5, 5, 4, 5, 5, 5, 5];
  const upcoming = seedRides.filter((ride) => ride.driverId === driver.id || ["accepted", "sent", "picked_up"].includes(ride.status)).slice(0, 3);
  return (
    <section className="page record-page">
      <PageHeader title={driver.name} kicker="DRIVERS / RECORD">
        <Button tone="ghost" onClick={onBack}>BACK</Button>
        <Button tone="ghost">EDIT</Button>
        <Button tone="primary" onClick={onAssign}>ASSIGN RIDE</Button>
      </PageHeader>
      <div className="record-layout">
        <aside className="record-sidebar">
          <div className="record-identity">
            <div className="photo-placeholder">DRIVER · {driver.name.split(" ").map((part) => part[0]).join("")}</div>
            <div>
              <h2>{driver.name}</h2>
              <Label>DRV · 0042 · SINCE 2023</Label>
              <div className="chip-row"><StatusChip status="accepted" label={driver.status.replace("_", " ")} /><StatusChip status="sent" label={`★ ${driver.rating}`} /></div>
            </div>
          </div>
          <RecordBlock title="CONTACT" rows={[driver.phone, `${driver.name.toLowerCase().replaceAll(" ", ".")}@drivenco.uk`]} />
          <div className="record-block">
            <Label>WORKING HOURS</Label>
            <div className="hours-grid">
              {["M 06-18", "T 06-18", "W 06-18", "T 06-18", "F 06-18", "S OFF", "S OFF"].map((item) => <span key={item}>{item}</span>)}
            </div>
          </div>
          <div className="record-block">
            <Label>SKILLS · LANGUAGES</Label>
            <div className="chip-row">{["EN", "FR", "AIRPORT", "NIGHT"].map((skill) => <StatusChip key={skill} status="sent" label={skill} />)}</div>
          </div>
          <RecordBlock title="NOTES" rows={["Uniform size 42L. Pair with preferred vehicle when possible.", "Knows Knightsbridge service routes cold."]} />
          <div className="record-alert">! DBS EXPIRES IN 33 DAYS</div>
        </aside>
        <section className="record-main">
          <div className="metric-strip">
            {[["247", "TRIPS · ALL TIME"], [String(driver.trips30), "THIS MONTH"], [String(driver.rating), "RATING · L12"], ["98%", "ON-TIME"], ["1.2K", "MILES · L30"]].map(([value, label]) => <div key={label}><b>{value}</b><span>{label}</span></div>)}
          </div>
          <div className="record-section">
            <div className="record-section-head"><Label>RECENT RATINGS · LAST 12</Label><span>VIEW ALL</span></div>
            <div className="rating-bars">{ratings.map((rating, index) => <i key={`${rating}-${index}`} style={{ height: `${rating * 12}px` }}><em>{rating}</em></i>)}</div>
          </div>
          <div className="record-columns">
            <TripMiniList title="UPCOMING · 3" rides={upcoming} />
            <RecentList />
          </div>
        </section>
      </div>
    </section>
  );
}

function ClientRecord({ client, onBack, onBook }: { client: Client; onBack: () => void; onBook: () => void }) {
  return (
    <section className="page record-page">
      <PageHeader title={client.name} kicker="CLIENTS / RECORD">
        <Button tone="ghost" onClick={onBack}>BACK</Button>
        <Button tone="ghost">EDIT</Button>
        <Button tone="primary" onClick={onBook}>NEW RIDE</Button>
      </PageHeader>
      <div className="record-layout">
        <aside className="record-sidebar">
          <div className="record-identity">
            <Avatar name={client.name} />
            <div>
              <h2>{client.name}</h2>
              <Label>CLI · 0211 · SINCE 2022</Label>
              <div className="chip-row"><StatusChip status="sent" label={client.type} />{client.type === "VIP" && <StatusChip status="accepted" label="VIP" />}</div>
            </div>
          </div>
          <RecordBlock title="CONTACT" rows={[client.phone, `${client.name.toLowerCase().replaceAll(" ", ".")}@example.com`, "EA · Priya Khan · +44 7700 900 098"]} />
          <RecordBlock title="SAVED ADDRESSES · 5" rows={["HOME · The Residence, Holland Park W11", "OFFICE · 32 Berkeley Sq W1", "SCHOOL · Notting Hill Prep", "HEATHROW · T5 First Wing entrance"]} />
          <RecordBlock title="PREFERENCES" rows={[`Preferred driver · ${drivers.find((driver) => driver.id === client.preferredDriverId)?.name ?? "Any"}`, "Quiet ride", "Meet & greet", "Invoice monthly"]} />
          {client.owes && <div className="record-alert">! BALANCE DUE · {client.owes}</div>}
        </aside>
        <section className="record-main">
          <div className="metric-strip">
            {[[client.ytd, "YTD · £"], [String(client.trips30), "TRIPS · L30"], ["96%", "ON-TIME"], ["4.8", "AVG RATING"], [client.nextTrip, "NEXT TRIP"]].map(([value, label]) => <div key={label}><b>{value}</b><span>{label}</span></div>)}
          </div>
          <div className="record-columns">
            <TripMiniList title="UPCOMING · 3" rides={seedRides.filter((ride) => ride.clientId === client.id).slice(0, 3)} />
            <RecentList />
          </div>
          <div className="record-section">
            <div className="record-section-head"><Label>DISPATCH NOTES</Label><span>VISIBLE TO DISPATCH ONLY</span></div>
            <p className="record-note">Prefers Hollis for airport transfers. Use service entrance at Holland Park. Household has three regular passengers and a standing Heathrow pattern on Fridays.</p>
          </div>
        </section>
      </div>
    </section>
  );
}

function RecordBlock({ title, rows }: { title: string; rows: string[] }) {
  return <div className="record-block"><Label>{title}</Label>{rows.map((row) => <p key={row}>{row}</p>)}</div>;
}

function TripMiniList({ title, rides }: { title: string; rides: Ride[] }) {
  return (
    <div className="record-section">
      <Label>{title}</Label>
      {rides.length === 0 ? <p className="record-note">No matching rides in the current seed set.</p> : rides.map((ride) => (
        <div key={ride.id} className="mini-trip">
          <span>{ride.time}</span>
          <b>{ride.pickupAddr} → {ride.dropAddr}<small>#{ride.shortId} · {ride.clientName.toUpperCase()}</small></b>
          <StatusChip status={ride.status} />
        </div>
      ))}
    </div>
  );
}

function RecentList() {
  return (
    <div className="record-section">
      <Label>RECENT · 5</Label>
      {["Yest 18:30 · Mayfair → Heathrow T5 · ★ 5", "Yest 09:15 · Belgravia → Canary Wharf · ★ 5", "Wed 17:00 · Holland Park → Soho · ★ 4", "Wed 08:00 · Hampstead → St. Pancras · ★ 5", "Tue 21:30 · Mayfair → Notting Hill · ★ 5"].map((row) => <p key={row} className="record-line">{row}</p>)}
    </div>
  );
}

function DirectoryToolbar({ placeholder, filters }: { placeholder: string; filters: string[] }) {
  return (
    <div className="directory-toolbar">
      <div className="search"><Search size={14} />{placeholder}</div>
      <div className="filter-spacer" />
      {filters.map((filter, index) => <button key={filter} className={clsx("filter", index === 0 && "is-active")}>{filter}</button>)}
    </div>
  );
}

function Inbox({ notifications, onClose, onMarkAll }: { notifications: NotificationItem[]; onClose: () => void; onMarkAll: () => void }) {
  return (
    <Drawer width={500} onClose={onClose} title="Inbox" kicker="NOTIFICATIONS">
      <div className="inbox-filters"><button>All {notifications.length}</button><button>Unread {notifications.filter((item) => !item.read).length}</button><button>Needs action</button><button>System</button></div>
      <div className="drawer-body">
        {notifications.map((item) => <div key={item.id} className={clsx("inbox-item", !item.read && "is-unread", item.severity === "loud" && "is-loud")}><b>{item.title}</b><small>{item.detail}</small><em>{item.age}</em>{item.action && <Button tone="primary">{item.action}</Button>}</div>)}
      </div>
      <div className="drawer-footer"><Button tone="ghost" onClick={onMarkAll}>MARK ALL READ</Button></div>
    </Drawer>
  );
}

function ToastStack({ notifications }: { notifications: NotificationItem[] }) {
  return (
    <aside className="toast-stack">
      {notifications.map((item) => <div key={item.id} className={clsx("toast", item.severity === "loud" && "is-loud")}><b>{item.title}</b><small>{item.detail}</small>{item.action && <button>{item.action}</button>}</div>)}
    </aside>
  );
}

function Drawer({ width, title, kicker, children, onClose }: { width: number; title: string; kicker: string; children: React.ReactNode; onClose: () => void }) {
  return (
    <div className="drawer-backdrop">
      <aside className="drawer" style={{ width }}>
        <div className="drawer-head"><div><Label color="amber">{kicker}</Label><h2>{title}</h2></div><button onClick={onClose}>×</button></div>
        {children}
      </aside>
    </div>
  );
}

function Field({ label, value, onChange, mono, textarea }: { label: string; value: string; onChange?: (value: string) => void; mono?: boolean; textarea?: boolean }) {
  const Component = textarea ? "textarea" : "input";
  return (
    <label className="field">
      <Label>{label}</Label>
      <Component className={clsx(mono && "mono")} value={value} readOnly={!onChange} onChange={(event) => onChange?.(event.target.value)} />
    </label>
  );
}

function Button({ children, tone = "secondary", onClick }: { children: React.ReactNode; tone?: "primary" | "secondary" | "ghost" | "danger"; onClick?: () => void }) {
  return <button className={`button ${tone}`} onClick={onClick}>{children}</button>;
}

function Label({ children, color }: { children: React.ReactNode; color?: "amber" | "red" }) {
  return <span className={clsx("label", color === "amber" && "amber", color === "red" && "red")}>{children}</span>;
}

function ViewToggle() {
  return <div className="view-toggle"><button className="is-active">Table</button><button>Board</button><button>Timeline</button></div>;
}

function StatusChip({ status, label }: { status: TripStatus | "on_duty" | "available" | "off_duty"; label?: string }) {
  const tone = status === "cancelled" || status === "no_show" ? "red" : status === "accepted" || status === "complete" || status === "on_duty" ? "green" : status === "sent" ? "teal" : status === "pending_assign" ? "purple" : "amber";
  return <span className={`chip ${tone}`}>{label ?? status.replace("_", " ")}</span>;
}

function Avatar({ name }: { name: string }) {
  return <span className="avatar">{name.split(" ").map((part) => part[0]).join("").slice(0, 2).toUpperCase()}</span>;
}

function eventSeed(ride: Ride): TripEvent[] {
  return [
    { tripId: ride.id, actorId: "driver-hollis", actorRole: "driver", event: "status_change", fromState: "arrived", toState: "picked_up", createdAt: "2026-05-08T11:14:00.000Z" },
    { tripId: ride.id, actorId: "driver-hollis", actorRole: "driver", event: "geofence_warning", fromState: "on_way", toState: "arrived", createdAt: "2026-05-08T11:08:00.000Z", payload: { distanceMetersFromPickup: 620 } },
    { tripId: ride.id, actorId: "dispatcher-ramsey", actorRole: "dispatcher", event: "status_change", fromState: "pending_assign", toState: "sent", createdAt: "2026-05-08T09:52:00.000Z" }
  ];
}
