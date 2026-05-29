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
    const body = await req.json();
    const { tripId, to, reason, distanceMetersFromPickup } = body;
    if (!tripId || !to) return json({ error: "tripId and to are required" }, { status: 400 });

    const { data: trip, error: tripError } = await supabase.from("trips").select("*").eq("id", tripId).single();
    if (tripError || !trip) return json({ error: "Trip not found" }, { status: 404 });
    if (profile.role === "driver" && trip.driver_id !== profile.id) {
      return json({ error: "Drivers can only update assigned trips" }, { status: 403 });
    }

    const now = new Date().toISOString();
    const patch: Record<string, unknown> = { status: to };
    const timestampKey = timestampByStatus[to];
    if (timestampKey) patch[timestampKey] = now;

    if (trip.status === "sent" && to === "declined") {
      if (!reason) return json({ error: "Declines require a reason" }, { status: 400 });
      patch.status = "pending_assign";
      patch.driver_id = null;
      patch.decline_count = (trip.decline_count ?? 0) + 1;
    }

    if (trip.status === "arrived" && to === "no_show") {
      const arrivedAt = trip.arrived_at ? new Date(trip.arrived_at).getTime() : 0;
      if (!arrivedAt || Date.now() - arrivedAt < 10 * 60_000) {
        return json({ error: "No-show requires at least 10 minutes at pickup" }, { status: 400 });
      }
    }

    const { data: updated, error: updateError } = await supabase
      .from("trips")
      .update(patch)
      .eq("id", tripId)
      .select("*")
      .single();
    if (updateError) return json({ error: updateError.message }, { status: 400 });

    const event = trip.status === "sent" && to === "declined" ? "decline" : "status_change";
    await supabase.from("trip_events").insert({
      trip_id: tripId,
      actor_id: profile.id,
      actor_role: profile.role,
      event,
      from_state: trip.status,
      to_state: updated.status,
      reason,
      payload: { distanceMetersFromPickup }
    });

    if (to === "arrived" && typeof distanceMetersFromPickup === "number" && distanceMetersFromPickup > 500) {
      await supabase.from("trip_events").insert({
        trip_id: tripId,
        actor_id: profile.id,
        actor_role: profile.role,
        event: "geofence_warning",
        from_state: trip.status,
        to_state: "arrived",
        payload: { distanceMetersFromPickup }
      });
    }

    return json({ trip: updated });
  } catch (error) {
    return json({ error: error instanceof Error ? error.message : "Unknown error" }, { status: 500 });
  }
});
