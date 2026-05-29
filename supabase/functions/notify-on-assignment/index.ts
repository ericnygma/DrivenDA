import { corsHeaders, json } from "../_shared/cors.ts";
import { getActor } from "../_shared/supabase.ts";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, { status: 405 });

  try {
    const { supabase, profile } = await getActor(req);
    if (!["dispatcher", "admin", "system"].includes(profile.role)) {
      return json({ error: "Only dispatchers can notify assignments" }, { status: 403 });
    }

    const { tripId } = await req.json();
    const { data: trip, error: tripError } = await supabase.from("trips").select("*").eq("id", tripId).single();
    if (tripError || !trip?.driver_id) return json({ error: "Trip with driver not found" }, { status: 404 });

    const { data: tokens } = await supabase.from("push_tokens").select("token").eq("user_id", trip.driver_id);
    const expoMessages = (tokens ?? []).map((row) => ({
      to: row.token,
      sound: "default",
      title: `New ride #${trip.short_id}`,
      body: `${new Date(trip.scheduled_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })} ${trip.pickup_addr} → ${trip.drop_addr}`,
      data: { tripId: trip.id }
    }));

    let pushDelivered = false;
    if (expoMessages.length > 0) {
      const response = await fetch("https://exp.host/--/api/v2/push/send", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(expoMessages)
      });
      pushDelivered = response.ok;
    }

    await supabase.from("notifications").insert({
      user_id: trip.driver_id,
      trip_id: trip.id,
      severity: "loud",
      title: `New assignment #${trip.short_id}`,
      body: `${trip.pickup_addr} → ${trip.drop_addr}`,
      action: "ACCEPT_OR_DECLINE"
    });

    await supabase.from("trip_events").insert({
      trip_id: trip.id,
      actor_id: profile.id,
      actor_role: profile.role,
      event: "status_change",
      from_state: trip.status,
      to_state: "sent",
      payload: {
        pushDelivered,
        smsFallbackAtSeconds: 60,
        autoPendingAtSeconds: 90
      }
    });

    return json({ pushDelivered, smsFallbackScheduled: true, autoPendingScheduled: true });
  } catch (error) {
    return json({ error: error instanceof Error ? error.message : "Unknown error" }, { status: 500 });
  }
});
