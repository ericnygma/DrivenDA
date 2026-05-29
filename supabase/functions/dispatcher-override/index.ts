import { corsHeaders, json } from "../_shared/cors.ts";
import { getActor } from "../_shared/supabase.ts";

const timestampByStatus: Record<string, string | undefined> = {
  sent: "sent_at",
  accepted: "accepted_at",
  on_way: "on_way_at",
  arrived: "arrived_at",
  picked_up: "picked_up_at",
  complete: "completed_at",
  cancelled: "cancelled_at"
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, { status: 405 });

  try {
    const { supabase, profile } = await getActor(req);
    if (!["dispatcher", "admin"].includes(profile.role)) {
      return json({ error: "Only dispatchers can override trips" }, { status: 403 });
    }

    const { tripId, to, reason, driverId, vehicleId } = await req.json();
    if (!tripId || !to || !reason?.trim()) {
      return json({ error: "tripId, to, and reason are required" }, { status: 400 });
    }

    const { data: trip, error: tripError } = await supabase.from("trips").select("*").eq("id", tripId).single();
    if (tripError || !trip) return json({ error: "Trip not found" }, { status: 404 });

    const patch: Record<string, unknown> = { status: to };
    if (driverId !== undefined) patch.driver_id = driverId;
    if (vehicleId !== undefined) patch.vehicle_id = vehicleId;
    const timestampKey = timestampByStatus[to];
    if (timestampKey) patch[timestampKey] = new Date().toISOString();

    const { data: updated, error: updateError } = await supabase
      .from("trips")
      .update(patch)
      .eq("id", tripId)
      .select("*")
      .single();
    if (updateError) return json({ error: updateError.message }, { status: 400 });

    await supabase.from("trip_events").insert({
      trip_id: tripId,
      actor_id: profile.id,
      actor_role: profile.role,
      event: "override",
      from_state: trip.status,
      to_state: updated.status,
      reason,
      payload: { driverId, vehicleId }
    });

    if (updated.driver_id) {
      await supabase.from("notifications").insert({
        user_id: updated.driver_id,
        trip_id: updated.id,
        severity: "loud",
        title: `Dispatcher override on #${updated.short_id}`,
        body: reason,
        action: "OPEN_TRIP"
      });
    }

    return json({ trip: updated });
  } catch (error) {
    return json({ error: error instanceof Error ? error.message : "Unknown error" }, { status: 500 });
  }
});
