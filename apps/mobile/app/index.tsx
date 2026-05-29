import { useMemo, useState } from "react";
import { Pressable, SafeAreaView, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { applyTransition, type TripStatus } from "@driven/shared";
import { initialOfflineSnapshot, markQueueSynced, queueMessage, queueStatusUpdate, type DriverOfflineSnapshot } from "../lib/offline-queue";

type MobileScreen = "briefing" | "day" | "incoming" | "on_way" | "arrived" | "picked_up" | "complete" | "chat" | "off_duty";

const manifest = [
  { id: "0429", time: "08:30", from: "Holland Park W11", to: "Heathrow T5", client: "Ashworth", status: "done" },
  { id: "0432", time: "11:00", from: "Chelsea SW3", to: "Heathrow T2", client: "Mr. Ito", status: "next" },
  { id: "0433", time: "12:30", from: "Marylebone W1", to: "Bond Street", client: "Marwan", status: "upcoming" },
  { id: "0436", time: "16:00", from: "Notting Hill W11", to: "Heathrow T3", client: "Ashworth", status: "upcoming" }
];

const trip = {
  id: "trip-0432",
  shortId: "0432",
  status: "sent" as TripStatus,
  driverId: "driver-hollis",
  scheduledAt: "2026-05-08T11:00:00.000Z",
  pickupAddr: "Chelsea SW3 · Sloane Avenue",
  dropAddr: "Heathrow T2 Departures",
  clientId: "client-ito",
  service: "transfer" as const,
  pax: 1,
  declineCount: 0
};

export default function DriverApp() {
  const [screen, setScreen] = useState<MobileScreen>("briefing");
  const [offline, setOffline] = useState(false);
  const [tripStatus, setTripStatus] = useState<TripStatus>("accepted");
  const [snapshot, setSnapshot] = useState<DriverOfflineSnapshot>(initialOfflineSnapshot);
  const [message, setMessage] = useState("");
  const visibleOffline = offline && snapshot.offlineSince;

  const nextAction = useMemo(() => {
    if (screen === "on_way") return { label: "MARK ARRIVED", to: "arrived" as TripStatus, next: "arrived" as MobileScreen };
    if (screen === "arrived") return { label: "PICKED UP", to: "picked_up" as TripStatus, next: "picked_up" as MobileScreen };
    if (screen === "picked_up") return { label: "COMPLETE RIDE", to: "complete" as TripStatus, next: "complete" as MobileScreen };
    return null;
  }, [screen]);

  function setOfflineMode(value: boolean) {
    setOffline(value);
    setSnapshot((current) => ({
      ...current,
      offlineSince: value ? current.offlineSince ?? new Date(Date.now() - 73_000).toISOString() : null
    }));
    if (!value) setSnapshot((current) => markQueueSynced(current));
  }

  function acceptIncoming() {
    const result = applyTransition(trip, {
      actorId: "driver-hollis",
      actorRole: "driver",
      to: "accepted",
      now: new Date().toISOString()
    });
    setTripStatus(result.trip.status);
    setScreen("on_way");
  }

  function progress() {
    if (!nextAction) return;
    if (offline) {
      setSnapshot((current) => queueStatusUpdate(current, { tripId: trip.id, to: nextAction.to }));
    }
    setTripStatus(nextAction.to);
    setScreen(nextAction.next);
  }

  function sendMessage() {
    if (!message.trim()) return;
    if (offline) {
      setSnapshot((current) => queueMessage(current, { tripId: trip.id, body: message.trim() }));
    }
    setMessage("");
  }

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.statusBar}>
        <Text style={styles.mono}>09:41</Text>
        <Text style={styles.mono}>{offline ? "NO SIGNAL" : "●●●● ▲ ▮"}</Text>
      </View>
      {visibleOffline && <Text style={styles.offline}>OFFLINE · 73S · STATUS CHANGES WILL SYNC</Text>}
      <View style={styles.kicker}><Text style={styles.kickerText}>DRIVER · {screen.replace("_", " ").toUpperCase()} · {snapshot.queuedStatusUpdates.length + snapshot.queuedMessages.length} QUEUED</Text></View>
      <View style={styles.tabs}>
        {(["briefing", "day", "incoming", "chat", "off_duty"] as MobileScreen[]).map((item) => (
          <Pressable key={item} onPress={() => setScreen(item)} style={[styles.tab, screen === item && styles.tabActive]}>
            <Text style={[styles.tabText, screen === item && styles.tabTextActive]}>{item.replace("_", " ")}</Text>
          </Pressable>
        ))}
      </View>
      <ScrollView style={styles.body} contentContainerStyle={styles.bodyContent}>
        {screen === "briefing" && <Briefing onIncoming={() => setScreen("incoming")} onOpenNext={() => setScreen("on_way")} offline={offline} setOffline={setOfflineMode} />}
        {screen === "day" && <DayView onOpenNext={() => setScreen("on_way")} />}
        {screen === "incoming" && <Incoming onAccept={acceptIncoming} onDecline={() => setScreen("briefing")} />}
        {(["on_way", "arrived", "picked_up", "complete"] as MobileScreen[]).includes(screen) && <TripFlow screen={screen} tripStatus={tripStatus} nextAction={nextAction} onProgress={progress} />}
        {screen === "chat" && <Chat message={message} setMessage={setMessage} onSend={sendMessage} queued={snapshot.queuedMessages.length} />}
        {screen === "off_duty" && <OffDuty onGoOff={() => setScreen("briefing")} />}
      </ScrollView>
    </SafeAreaView>
  );
}

function DayView({ onOpenNext }: { onOpenNext: () => void }) {
  const hours = [7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19];
  const hourHeight = 44;
  const nowTop = (9.68 - hours[0]) * hourHeight;

  function rideTop(time: string) {
    const [hh = 7, mm = 0] = time.split(":").map(Number);
    return (hh + mm / 60 - hours[0]) * hourHeight;
  }

  return (
    <View style={styles.dayShell}>
      <View style={styles.dayHeader}>
        <View>
          <Text style={styles.labelAmber}>FRI 08 MAY · DAY</Text>
          <Text style={styles.strong}>4 rides · 7h booked</Text>
        </View>
        <Text style={styles.chip}>DAY</Text>
      </View>
      <View style={[styles.timeline, { height: hours.length * hourHeight + 92 }]}>
        <View style={styles.timeRail}>
          {hours.map((hour) => (
            <Text key={hour} style={[styles.hourLabel, { height: hourHeight }]}>{String(hour).padStart(2, "0")}:00</Text>
          ))}
        </View>
        <View style={styles.timelineLane}>
          {hours.map((hour, index) => <View key={hour} style={[styles.hourLine, { top: index * hourHeight }]} />)}
          <View style={[styles.nowLine, { top: nowTop }]}>
            <Text style={styles.nowLabel}>NOW</Text>
            <View style={styles.nowDot} />
          </View>
          {manifest.map((ride) => {
            const isNext = ride.status === "next";
            const done = ride.status === "done";
            return (
              <Pressable key={ride.id} onPress={isNext ? onOpenNext : undefined} style={[styles.timelineRide, { top: rideTop(ride.time) }, isNext && styles.timelineRideNext, done && styles.timelineRideDone]}>
                <View style={styles.timelineRideHead}>
                  <Text style={[styles.time, isNext && styles.timelineNextText]}>{ride.time}</Text>
                  <Text style={[styles.timelineBadge, isNext && styles.timelineBadgeNext]}>{isNext ? "NEXT" : done ? "DONE" : "UPCOMING"}</Text>
                </View>
                <Text style={styles.strong} numberOfLines={1}>{ride.from} → {ride.to}</Text>
                <Text style={styles.monoMuted}>{ride.client.toUpperCase()}</Text>
              </Pressable>
            );
          })}
        </View>
      </View>
      <View style={styles.dayFooter}>
        <View style={styles.rowGrow}>
          <Text style={styles.labelAmber}>UP NEXT · IN 24M</Text>
          <Text style={styles.strong}>11:00 → HEATHROW T2</Text>
        </View>
        <Pressable style={styles.smallPrimaryButton} onPress={onOpenNext}><Text style={styles.primaryText}>OPEN</Text></Pressable>
      </View>
    </View>
  );
}

function Briefing({ onIncoming, onOpenNext, offline, setOffline }: { onIncoming: () => void; onOpenNext: () => void; offline: boolean; setOffline: (value: boolean) => void }) {
  return (
    <>
      <View style={styles.hero}>
        <Text style={styles.label}>FRI 08 MAY · 09:41</Text>
        <Text style={styles.title}>Morning, Hollis.</Text>
        <Text style={styles.muted}>4 rides · 1 done · next up <Text style={styles.amber}>11:00 · Mr. Ito</Text> for Heathrow T2.</Text>
      </View>
      <View style={styles.payStrip}>
        <Metric label="TODAY · EST." value="£312.00" />
        <Metric label="THIS WEEK" value="£1,184.00" />
      </View>
      <View style={styles.note}><Text style={styles.strong}>J. Ramsey · Dispatch</Text><Text style={styles.muted}>KX72 in bay 2. Ito has NH flight at 13:45 — push for 11:05 latest.</Text></View>
      {manifest.map((ride) => <View key={ride.id} style={[styles.manifestRow, ride.status === "next" && styles.nextRide]}><Text style={styles.time}>{ride.time}</Text><View style={styles.rowGrow}><Text style={styles.strong}>{ride.from} → {ride.to}</Text><Text style={styles.monoMuted}>{ride.client.toUpperCase()} · #{ride.id}</Text></View><Text style={styles.chip}>{ride.status}</Text></View>)}
      <View style={styles.actions}><Pressable style={styles.secondaryButton} onPress={onIncoming}><Text style={styles.secondaryText}>SIM PUSH</Text></Pressable><Pressable style={styles.primaryButton} onPress={onOpenNext}><Text style={styles.primaryText}>OPEN NEXT · 11:00</Text></Pressable></View>
      <Pressable style={styles.linkButton} onPress={() => setOffline(!offline)}><Text style={styles.linkText}>{offline ? "RECONNECT & DRAIN QUEUE" : "SIMULATE OFFLINE"}</Text></Pressable>
    </>
  );
}

function Incoming({ onAccept, onDecline }: { onAccept: () => void; onDecline: () => void }) {
  return (
    <View>
      <View style={styles.assignmentBanner}><View><Text style={styles.labelAmber}>NEW ASSIGNMENT</Text><Text style={styles.monoMuted}>FROM J. RAMSEY · DISPATCH · 11s ago</Text></View><Text style={styles.countdown}>79</Text></View>
      <Text style={styles.bigTime}>11:00</Text>
      <RouteCard />
      <View style={styles.note}><Text style={styles.strong}>Mr. Ito · 1 pax</Text><Text style={styles.muted}>NH 0212 → HND · 13:45 · QUIET RIDE</Text></View>
      <Metric label="EST. EARNINGS" value="£165" />
      <Text style={styles.monoMutedCenter}>SMS BACKUP TRIGGERS AT 60s · AUTO-DECLINE AT 90s</Text>
      <View style={styles.actions}><Pressable style={styles.dangerButton} onPress={onDecline}><Text style={styles.dangerText}>DECLINE</Text></Pressable><Pressable style={styles.primaryButtonWide} onPress={onAccept}><Text style={styles.primaryText}>ACCEPT</Text></Pressable></View>
    </View>
  );
}

function TripFlow({ screen, tripStatus, nextAction, onProgress }: { screen: MobileScreen; tripStatus: TripStatus; nextAction: { label: string; to: TripStatus; next: MobileScreen } | null; onProgress: () => void }) {
  return (
    <>
      <Text style={styles.labelAmber}>#{trip.shortId} · {tripStatus.toUpperCase()}</Text>
      <Text style={styles.title}>{screen === "complete" ? "Ride complete." : "Chelsea → Heathrow T2"}</Text>
      <Stepper stage={screen} />
      <RouteCard />
      <View style={styles.note}><Text style={styles.strong}>Client notes</Text><Text style={styles.muted}>Quiet rider. Construction at #142-148, use Lucan Place if blocked.</Text></View>
      {screen === "complete" ? <TextInput style={styles.notesInput} multiline placeholder="Completion notes…" placeholderTextColor="#5C6470" /> : null}
      {nextAction ? <Pressable style={styles.primaryButtonWide} onPress={onProgress}><Text style={styles.primaryText}>{nextAction.label}</Text></Pressable> : <Pressable style={styles.primaryButtonWide}><Text style={styles.primaryText}>SAVE COMPLETION</Text></Pressable>}
    </>
  );
}

function Chat({ message, setMessage, onSend, queued }: { message: string; setMessage: (value: string) => void; onSend: () => void; queued: number }) {
  return (
    <>
      {["KX72 in bay 2. Keys with concierge as usual.", "Got it. Heading down now.", "Picked up. Quiet rider — running smooth."].map((body, index) => <View key={body} style={[styles.bubble, index > 0 && styles.myBubble]}><Text style={index > 0 ? styles.myBubbleText : styles.bubbleText}>{body}</Text><Text style={styles.bubbleMeta}>{index === 2 && queued > 0 ? "SENDING" : "READ"}</Text></View>)}
      <View style={styles.chatInput}><TextInput value={message} onChangeText={setMessage} placeholder="Message…" placeholderTextColor="#5C6470" style={styles.chatTextInput} /><Pressable style={styles.sendButton} onPress={onSend}><Text style={styles.primaryText}>↑</Text></Pressable></View>
    </>
  );
}

function OffDuty({ onGoOff }: { onGoOff: () => void }) {
  return (
    <>
      <Text style={styles.check}>✓</Text>
      <Text style={styles.labelGreen}>SHIFT COMPLETE · 18:08</Text>
      <Text style={styles.titleCenter}>Wrap it up, Hollis.</Text>
      <Text style={styles.mutedCenter}>4 trips, 1 cancellation, 11h 38m on duty.</Text>
      <Metric label="EARNED TODAY" value="£487.50" />
      {["Vehicle parked at base", "Keys returned to concierge", "Fuel level ≥ 1/2 tank", "Cabin tidy", "Damage report"].map((item, index) => <View key={item} style={styles.checkRow}><Text style={[styles.checkbox, index < 3 && styles.checkboxDone]}>{index < 3 ? "✓" : ""}</Text><Text style={styles.strong}>{item}</Text></View>)}
      <Pressable style={styles.primaryButtonWide} onPress={onGoOff}><Text style={styles.primaryText}>GO OFF DUTY</Text></Pressable>
    </>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return <View style={styles.metric}><Text style={styles.label}>{label}</Text><Text style={styles.metricValue}>{value}</Text></View>;
}

function RouteCard() {
  return <View style={styles.route}><Text style={styles.labelAmber}>PICKUP · 11:00</Text><Text style={styles.strong}>Chelsea SW3 · Sloane Avenue</Text><Text style={styles.label}>DROP · EST 11:55</Text><Text style={styles.strong}>Heathrow T2 Departures</Text></View>;
}

function Stepper({ stage }: { stage: MobileScreen }) {
  const steps = ["on_way", "arrived", "picked_up", "complete"];
  const activeIndex = steps.indexOf(stage);
  return <View style={styles.stepper}>{steps.map((step, index) => <Text key={step} style={[styles.step, index <= activeIndex && styles.stepActive]}>{step.replace("_", " ")}</Text>)}</View>;
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: "#0F1216" },
  statusBar: { height: 36, paddingHorizontal: 24, flexDirection: "row", alignItems: "flex-end", justifyContent: "space-between" },
  mono: { fontFamily: "Courier", color: "#E7EBF0", fontSize: 13, fontWeight: "700" },
  offline: { padding: 8, borderTopWidth: 1, borderBottomWidth: 1, borderColor: "#E26D5C", color: "#E26D5C", textAlign: "center", fontFamily: "Courier", fontSize: 10, fontWeight: "700" },
  kicker: { padding: 7, borderTopWidth: 1, borderBottomWidth: 1, borderColor: "#F2A23C", backgroundColor: "rgba(242,162,60,0.08)" },
  kickerText: { color: "#F2A23C", textAlign: "center", fontFamily: "Courier", fontSize: 9, fontWeight: "700", letterSpacing: 1 },
  tabs: { flexDirection: "row", gap: 6, padding: 10, borderBottomWidth: 1, borderColor: "#2A313B" },
  tab: { flex: 1, borderWidth: 1, borderColor: "#374050", borderRadius: 4, padding: 7 },
  tabActive: { backgroundColor: "#F2A23C", borderColor: "#F2A23C" },
  tabText: { color: "#8A93A0", textAlign: "center", fontFamily: "Courier", fontSize: 9, fontWeight: "700", textTransform: "uppercase" },
  tabTextActive: { color: "#0F1216" },
  body: { flex: 1 },
  bodyContent: { padding: 18, gap: 12 },
  hero: { borderBottomWidth: 1, borderColor: "#2A313B", paddingBottom: 14 },
  label: { color: "#5C6470", fontFamily: "Courier", fontSize: 10, fontWeight: "700", letterSpacing: 1, textTransform: "uppercase" },
  labelAmber: { color: "#F2A23C", fontFamily: "Courier", fontSize: 10, fontWeight: "700", letterSpacing: 1, textTransform: "uppercase" },
  labelGreen: { color: "#74C28A", fontFamily: "Courier", fontSize: 10, fontWeight: "700", letterSpacing: 1, textAlign: "center" },
  title: { color: "#E7EBF0", fontSize: 24, fontWeight: "700", marginTop: 6 },
  titleCenter: { color: "#E7EBF0", fontSize: 24, fontWeight: "700", marginTop: 8, textAlign: "center" },
  muted: { color: "#8A93A0", lineHeight: 20, marginTop: 6 },
  mutedCenter: { color: "#8A93A0", lineHeight: 20, textAlign: "center", marginTop: 6 },
  amber: { color: "#F2A23C", fontWeight: "700" },
  payStrip: { flexDirection: "row", gap: 8 },
  metric: { flex: 1, backgroundColor: "#171B21", borderWidth: 1, borderColor: "#2A313B", borderRadius: 4, padding: 12 },
  metricValue: { color: "#F2A23C", fontFamily: "Courier", fontSize: 23, fontWeight: "700", marginTop: 5 },
  note: { backgroundColor: "#171B21", borderWidth: 1, borderColor: "#2A313B", borderRadius: 4, padding: 12 },
  strong: { color: "#E7EBF0", fontWeight: "700" },
  manifestRow: { flexDirection: "row", gap: 10, alignItems: "center", paddingVertical: 12, borderBottomWidth: 1, borderColor: "#2A313B" },
  nextRide: { backgroundColor: "rgba(242,162,60,0.05)", borderLeftWidth: 3, borderLeftColor: "#F2A23C", paddingLeft: 8 },
  time: { width: 50, color: "#F2A23C", fontFamily: "Courier", fontSize: 14, fontWeight: "700" },
  rowGrow: { flex: 1 },
  monoMuted: { color: "#8A93A0", fontFamily: "Courier", fontSize: 10, marginTop: 3 },
  monoMutedCenter: { color: "#5C6470", fontFamily: "Courier", fontSize: 10, marginVertical: 12, textAlign: "center" },
  chip: { color: "#F2A23C", borderWidth: 1, borderColor: "#F2A23C", borderRadius: 3, paddingHorizontal: 6, paddingVertical: 2, fontFamily: "Courier", fontSize: 9, fontWeight: "700", textTransform: "uppercase" },
  actions: { flexDirection: "row", gap: 10, marginTop: 10 },
  primaryButton: { flex: 1, backgroundColor: "#F2A23C", borderRadius: 5, padding: 14 },
  primaryButtonWide: { flex: 2, backgroundColor: "#F2A23C", borderRadius: 5, padding: 15, marginTop: 12 },
  primaryText: { color: "#0F1216", fontFamily: "Courier", fontSize: 12, fontWeight: "700", textAlign: "center" },
  secondaryButton: { borderWidth: 1, borderColor: "#374050", borderRadius: 5, padding: 14 },
  secondaryText: { color: "#8A93A0", fontFamily: "Courier", fontSize: 12, fontWeight: "700" },
  dangerButton: { flex: 1, borderWidth: 1.5, borderColor: "#E26D5C", borderRadius: 5, padding: 15 },
  dangerText: { color: "#E26D5C", fontFamily: "Courier", fontSize: 12, fontWeight: "700", textAlign: "center" },
  linkButton: { padding: 12 },
  linkText: { color: "#F2A23C", fontFamily: "Courier", fontSize: 11, fontWeight: "700", textAlign: "center" },
  assignmentBanner: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", borderBottomWidth: 1, borderColor: "#F2A23C", paddingBottom: 14 },
  countdown: { width: 52, height: 52, borderRadius: 26, borderWidth: 3, borderColor: "#F2A23C", color: "#F2A23C", textAlign: "center", paddingTop: 14, fontFamily: "Courier", fontWeight: "700" },
  bigTime: { color: "#E7EBF0", fontFamily: "Courier", fontSize: 48, fontWeight: "700", marginVertical: 18 },
  route: { backgroundColor: "#171B21", borderWidth: 1, borderColor: "#2A313B", borderRadius: 4, padding: 14, gap: 5 },
  stepper: { flexDirection: "row", gap: 4, marginVertical: 14 },
  step: { flex: 1, borderWidth: 1, borderColor: "#2A313B", color: "#5C6470", textAlign: "center", padding: 7, borderRadius: 3, fontFamily: "Courier", fontSize: 8, fontWeight: "700", textTransform: "uppercase" },
  stepActive: { backgroundColor: "#F2A23C", borderColor: "#F2A23C", color: "#0F1216" },
  notesInput: { minHeight: 96, borderWidth: 1, borderColor: "#374050", backgroundColor: "#171B21", color: "#E7EBF0", borderRadius: 4, padding: 12, marginTop: 12 },
  bubble: { alignSelf: "flex-start", maxWidth: "82%", backgroundColor: "#171B21", borderWidth: 1, borderColor: "#374050", borderRadius: 14, padding: 10 },
  myBubble: { alignSelf: "flex-end", backgroundColor: "#F2A23C", borderColor: "#F2A23C" },
  bubbleText: { color: "#E7EBF0" },
  myBubbleText: { color: "#0F1216", fontWeight: "600" },
  bubbleMeta: { color: "#5C6470", fontFamily: "Courier", fontSize: 9, marginTop: 4 },
  chatInput: { flexDirection: "row", gap: 8, alignItems: "center", borderTopWidth: 1, borderColor: "#2A313B", paddingTop: 12 },
  chatTextInput: { flex: 1, borderWidth: 1, borderColor: "#374050", backgroundColor: "#171B21", color: "#E7EBF0", borderRadius: 18, paddingHorizontal: 14, paddingVertical: 10 },
  sendButton: { width: 38, height: 38, borderRadius: 19, backgroundColor: "#F2A23C", alignItems: "center", justifyContent: "center" },
  check: { width: 56, height: 56, borderRadius: 28, backgroundColor: "#74C28A", color: "#0F1216", textAlign: "center", paddingTop: 10, fontSize: 30, fontWeight: "700", alignSelf: "center" },
  checkRow: { flexDirection: "row", gap: 12, alignItems: "center", paddingVertical: 10, borderBottomWidth: 1, borderColor: "#2A313B" },
  checkbox: { width: 22, height: 22, borderRadius: 3, borderWidth: 1, borderColor: "#374050", color: "#0F1216", textAlign: "center", fontWeight: "700" },
  checkboxDone: { backgroundColor: "#F2A23C", borderColor: "#F2A23C" },
  dayShell: { flex: 1, minHeight: 680 },
  dayHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingBottom: 12, borderBottomWidth: 1, borderColor: "#2A313B" },
  timeline: { flexDirection: "row", marginTop: 14, position: "relative" },
  timeRail: { width: 56, paddingTop: 8 },
  hourLabel: { color: "#5C6470", fontFamily: "Courier", fontSize: 10 },
  timelineLane: { flex: 1, position: "relative", paddingTop: 8 },
  hourLine: { position: "absolute", left: 0, right: 0, height: 1, backgroundColor: "#2A313B", opacity: 0.55 },
  nowLine: { position: "absolute", left: -8, right: 0, height: 2, backgroundColor: "#F2A23C", zIndex: 5 },
  nowLabel: { position: "absolute", left: -42, top: -8, color: "#F2A23C", fontFamily: "Courier", fontSize: 10, fontWeight: "700" },
  nowDot: { position: "absolute", right: 0, top: -4, width: 9, height: 9, borderRadius: 5, backgroundColor: "#F2A23C" },
  timelineRide: { position: "absolute", left: 0, right: 0, minHeight: 72, backgroundColor: "#171B21", borderWidth: 1, borderColor: "#374050", borderLeftWidth: 3, borderLeftColor: "#A8701E", borderRadius: 4, padding: 10 },
  timelineRideNext: { backgroundColor: "#1E232B", borderColor: "#F2A23C", borderLeftColor: "#F2A23C" },
  timelineRideDone: { opacity: 0.55, borderLeftColor: "#74C28A" },
  timelineRideHead: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 5 },
  timelineNextText: { color: "#F2A23C" },
  timelineBadge: { color: "#5C6470", fontFamily: "Courier", fontSize: 9, fontWeight: "700" },
  timelineBadgeNext: { color: "#0F1216", backgroundColor: "#F2A23C", borderRadius: 3, paddingHorizontal: 5, paddingVertical: 2 },
  dayFooter: { position: "absolute", left: 0, right: 0, bottom: 0, flexDirection: "row", gap: 12, alignItems: "center", backgroundColor: "#1E232B", borderTopWidth: 1, borderColor: "#F2A23C", padding: 14 },
  smallPrimaryButton: { backgroundColor: "#F2A23C", borderRadius: 5, paddingHorizontal: 16, paddingVertical: 12 }
});
