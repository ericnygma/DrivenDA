"use client";

import { useMemo, useState } from "react";
import { ArrowLeft, Check, MessageSquare, Moon, Signal, WifiOff } from "lucide-react";
import type { TripStatus } from "@driven/shared";
import { clsx } from "@driven/ui";

type DriverScreen = "briefing" | "day" | "incoming" | "on_way" | "arrived" | "picked_up" | "complete" | "chat" | "off_duty";

const manifest = [
  { id: "0429", time: "08:30", from: "Holland Park W11", to: "Heathrow T5", client: "Ashworth", status: "done" },
  { id: "0432", time: "11:00", from: "Chelsea SW3", to: "Heathrow T2", client: "Mr. Ito", status: "next" },
  { id: "0433", time: "12:30", from: "Marylebone W1", to: "Bond Street", client: "Marwan", status: "upcoming" },
  { id: "0436", time: "16:00", from: "Notting Hill W11", to: "Heathrow T3", client: "Ashworth", status: "upcoming" }
];

const flowOrder: DriverScreen[] = ["on_way", "arrived", "picked_up", "complete"];

export function DriverPhonePreview() {
  const [screen, setScreen] = useState<DriverScreen>("briefing");
  const [offline, setOffline] = useState(false);
  const [queued, setQueued] = useState(0);
  const [tripStatus, setTripStatus] = useState<TripStatus>("accepted");

  const nextAction = useMemo(() => {
    if (screen === "on_way") return { label: "MARK ARRIVED", status: "arrived" as TripStatus, screen: "arrived" as DriverScreen };
    if (screen === "arrived") return { label: "PICKED UP", status: "picked_up" as TripStatus, screen: "picked_up" as DriverScreen };
    if (screen === "picked_up") return { label: "COMPLETE RIDE", status: "complete" as TripStatus, screen: "complete" as DriverScreen };
    return null;
  }, [screen]);

  function acceptAssignment() {
    setTripStatus("accepted");
    setScreen("on_way");
  }

  function progressTrip() {
    if (!nextAction) return;
    if (offline) setQueued((value) => value + 1);
    setTripStatus(nextAction.status);
    setScreen(nextAction.screen);
  }

  const activeStage = flowOrder.includes(screen) ? screen : null;

  return (
    <main className="driver-preview">
      <section className="driver-preview-header">
        <a className="driver-back" href="/">
          <ArrowLeft size={15} />
          Dispatcher
        </a>
        <div>
          <span className="label amber">Driver UI.html · implemented route</span>
          <h1>Driver phone workflow</h1>
        </div>
        <div className="driver-preview-actions">
          <button className={clsx("command", offline && "is-alert")} onClick={() => setOffline((value) => !value)}>
            {offline ? <WifiOff size={14} /> : <Signal size={14} />}
            {offline ? "RECONNECT" : "SIM OFFLINE"}
          </button>
          <a className="command" href="/">
            WEB CONSOLE
          </a>
        </div>
      </section>

      <section className="driver-stage">
        <aside className="driver-state-rail">
          <span className="label">Primary states</span>
          {(["briefing", "day", "incoming", "on_way", "arrived", "picked_up", "complete", "chat", "off_duty"] as DriverScreen[]).map((item) => (
            <button key={item} className={clsx("state-button", screen === item && "is-active")} onClick={() => setScreen(item)}>
              {item.replace("_", " ")}
            </button>
          ))}
        </aside>

        <article className="phone-frame" aria-label="Driver app preview">
          <div className="phone-speaker" />
          <div className="phone-screen">
            <header className="phone-status">
              <b>09:41</b>
              <span>{offline ? "NO SIGNAL" : "●●●● ▲ ▮"}</span>
            </header>
            {offline && <div className="driver-offline">OFFLINE · 73S · STATUS CHANGES WILL SYNC</div>}
            <div className="driver-kicker">
              DRIVER · {screen.replace("_", " ").toUpperCase()} · {queued} QUEUED
            </div>
            <nav className="driver-tabs" aria-label="Driver app sections">
              {(["briefing", "day", "incoming", "chat", "off_duty"] as DriverScreen[]).map((item) => (
                <button key={item} className={clsx(screen === item && "is-active")} onClick={() => setScreen(item)}>
                  {item.replace("_", " ")}
                </button>
              ))}
            </nav>
            <div className="driver-scroll">
              {screen === "briefing" && <Briefing onIncoming={() => setScreen("incoming")} onOpenNext={() => setScreen("on_way")} />}
              {screen === "day" && <DayView onOpenNext={() => setScreen("on_way")} />}
              {screen === "incoming" && <Incoming onAccept={acceptAssignment} onDecline={() => setScreen("briefing")} />}
              {activeStage && <TripFlow stage={activeStage} tripStatus={tripStatus} onProgress={progressTrip} nextAction={nextAction} />}
              {screen === "chat" && <DriverChat queued={queued} onQueue={() => setQueued((value) => value + 1)} />}
              {screen === "off_duty" && <OffDuty onDone={() => setScreen("briefing")} />}
            </div>
          </div>
        </article>

        <aside className="driver-design-notes">
          <span className="label amber">Design coverage</span>
          <h2>Driver UI artboards</h2>
          <p>Briefing home, day timeline, push takeover, status flow, offline banner, chat, and off-duty wrap are represented as live UI states.</p>
          <div className="coverage-grid">
            {["390 x 844 phone frame", "IBM Plex + mono labels", "Amber primary actions", "Offline queue indicator", "Tiered push takeover", "Safe-area style chrome"].map((item) => (
              <span key={item}>{item}</span>
            ))}
          </div>
        </aside>
      </section>
    </main>
  );
}

function Briefing({ onIncoming, onOpenNext }: { onIncoming: () => void; onOpenNext: () => void }) {
  return (
    <>
      <section className="driver-hero">
        <span className="label">FRI 08 MAY · 09:41</span>
        <h2>Morning, Hollis.</h2>
        <p>4 rides · 1 done · next up <b>11:00 · Mr. Ito</b> for Heathrow T2.</p>
      </section>
      <div className="driver-pay-strip">
        <Metric label="TODAY · EST." value="£312.00" />
        <Metric label="THIS WEEK" value="£1,184.00" />
      </div>
      <Note title="J. Ramsey · Dispatch">KX72 in bay 2. Ito has NH flight at 13:45. Push for 11:05 latest.</Note>
      <div className="manifest-list">
        {manifest.map((ride) => (
          <button key={ride.id} className={clsx("manifest-row", ride.status === "next" && "is-next")} onClick={ride.status === "next" ? onOpenNext : undefined}>
            <span className="manifest-time">{ride.time}</span>
            <span>
              <b>{ride.from} → {ride.to}</b>
              <small>{ride.client.toUpperCase()} · #{ride.id}</small>
            </span>
            <em>{ride.status}</em>
          </button>
        ))}
      </div>
      <div className="driver-actions">
        <button className="driver-secondary" onClick={onIncoming}>SIM PUSH</button>
        <button className="driver-primary" onClick={onOpenNext}>OPEN NEXT · 11:00</button>
      </div>
    </>
  );
}

function DayView({ onOpenNext }: { onOpenNext: () => void }) {
  const startHour = 7;
  const hours = [7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19];
  const hourHeight = 44;

  function topFor(time: string) {
    const [hour = 7, minute = 0] = time.split(":").map(Number);
    return (hour + minute / 60 - startHour) * hourHeight;
  }

  return (
    <section className="phone-day">
      <div className="phone-day-head">
        <span>
          <span className="label amber">FRI 08 MAY · DAY</span>
          <b>4 rides · 7h booked</b>
        </span>
        <em>DAY</em>
      </div>
      <div className="phone-timeline" style={{ height: hours.length * hourHeight + 92 }}>
        <div className="time-rail">
          {hours.map((hour) => (
            <span key={hour} style={{ height: hourHeight }}>{String(hour).padStart(2, "0")}:00</span>
          ))}
        </div>
        <div className="time-lane">
          {hours.map((hour, index) => <span key={hour} className="hour-line" style={{ top: index * hourHeight }} />)}
          <div className="now-line" style={{ top: (9.68 - startHour) * hourHeight }}>
            <b>NOW</b>
            <i />
          </div>
          {manifest.map((ride) => (
            <button key={ride.id} className={clsx("timeline-ride", ride.status === "next" && "is-next", ride.status === "done" && "is-done")} style={{ top: topFor(ride.time) }} onClick={ride.status === "next" ? onOpenNext : undefined}>
              <span>
                <b>{ride.time}</b>
                <em>{ride.status === "next" ? "NEXT" : ride.status === "done" ? "DONE" : "UPCOMING"}</em>
              </span>
              <strong>{ride.from} → {ride.to}</strong>
              <small>{ride.client.toUpperCase()}</small>
            </button>
          ))}
        </div>
      </div>
      <div className="day-footer">
        <span>
          <span className="label amber">UP NEXT · IN 24M</span>
          <b>11:00 → HEATHROW T2</b>
        </span>
        <button className="driver-primary compact" onClick={onOpenNext}>OPEN</button>
      </div>
    </section>
  );
}

function Incoming({ onAccept, onDecline }: { onAccept: () => void; onDecline: () => void }) {
  return (
    <section>
      <div className="assignment-banner">
        <span>
          <span className="label amber">NEW ASSIGNMENT</span>
          <small>FROM J. RAMSEY · DISPATCH · 11s ago</small>
        </span>
        <b>79</b>
      </div>
      <div className="big-time">11:00</div>
      <RouteCard />
      <Note title="Mr. Ito · 1 pax">NH 0212 → HND · 13:45 · Quiet ride.</Note>
      <Metric label="EST. EARNINGS" value="£165" />
      <p className="driver-center-copy">SMS BACKUP TRIGGERS AT 60s · AUTO-DECLINE AT 90s</p>
      <div className="driver-actions">
        <button className="driver-danger" onClick={onDecline}>DECLINE</button>
        <button className="driver-primary wide" onClick={onAccept}>ACCEPT</button>
      </div>
    </section>
  );
}

function TripFlow({ stage, tripStatus, nextAction, onProgress }: { stage: DriverScreen; tripStatus: TripStatus; nextAction: { label: string } | null; onProgress: () => void }) {
  return (
    <>
      <span className="label amber">#0432 · {tripStatus.toUpperCase()}</span>
      <h2 className="driver-title">{stage === "complete" ? "Ride complete." : "Chelsea → Heathrow T2"}</h2>
      <div className="driver-stepper">
        {flowOrder.map((step) => (
          <span key={step} className={clsx(flowOrder.indexOf(step) <= flowOrder.indexOf(stage) && "is-active")}>
            {step.replace("_", " ")}
          </span>
        ))}
      </div>
      <RouteCard />
      <Note title="Client notes">Quiet rider. Construction at #142-148, use Lucan Place if blocked.</Note>
      {stage === "complete" && <textarea className="completion-notes" placeholder="Completion notes..." defaultValue="Passenger dropped at T2 departures. Smooth handoff." />}
      <button className="driver-primary wide" onClick={nextAction ? onProgress : undefined}>
        {nextAction?.label ?? "SAVE COMPLETION"}
      </button>
    </>
  );
}

function DriverChat({ queued, onQueue }: { queued: number; onQueue: () => void }) {
  return (
    <section className="phone-chat">
      <div className="chat-header-strip">
        <MessageSquare size={16} />
        <span>
          <b>Dispatch</b>
          <small>{queued ? `${queued} queued locally` : "Realtime channel open"}</small>
        </span>
      </div>
      {["KX72 in bay 2. Keys with concierge as usual.", "Got it. Heading down now.", "Picked up. Quiet rider, running smooth."].map((body, index) => (
        <div key={body} className={clsx("driver-bubble", index > 0 && "mine")}>
          <p>{body}</p>
          <small>{index === 2 && queued > 0 ? "SENDING" : "READ"}</small>
        </div>
      ))}
      <div className="phone-chat-input">
        <span>Message...</span>
        <button onClick={onQueue}>↑</button>
      </div>
    </section>
  );
}

function OffDuty({ onDone }: { onDone: () => void }) {
  return (
    <section className="off-duty">
      <div className="off-check"><Check size={31} /></div>
      <span className="label green">SHIFT COMPLETE · 18:08</span>
      <h2>Wrap it up, Hollis.</h2>
      <p>4 trips, 1 cancellation, 11h 38m on duty.</p>
      <Metric label="EARNED TODAY" value="£487.50" />
      {["Vehicle parked at base", "Keys returned to concierge", "Fuel level >= 1/2 tank", "Cabin tidy", "Damage report"].map((item, index) => (
        <label key={item} className="off-duty-row">
          <span className={clsx(index < 3 && "checked")}>{index < 3 ? "✓" : ""}</span>
          {item}
        </label>
      ))}
      <button className="driver-primary wide" onClick={onDone}>
        <Moon size={14} />
        GO OFF DUTY
      </button>
    </section>
  );
}

function RouteCard() {
  return (
    <section className="route-card">
      <span className="label amber">PICKUP · 11:00</span>
      <b>Chelsea SW3 · Sloane Avenue</b>
      <span className="label">DROP · EST 11:55</span>
      <b>Heathrow T2 Departures</b>
    </section>
  );
}

function Note({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="driver-note">
      <b>{title}</b>
      <p>{children}</p>
    </section>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <section className="driver-metric">
      <span className="label">{label}</span>
      <b>{value}</b>
    </section>
  );
}
