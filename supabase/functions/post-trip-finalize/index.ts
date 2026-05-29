import { corsHeaders, json } from "../_shared/cors.ts";
import { getActor } from "../_shared/supabase.ts";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, { status: 405 });

  try {
    const { supabase, profile } = await getActor(req);
    const { tripId, waitMinutes = 0, tip = 0, adjustment = 0 } = await req.json();
    const { data: trip, error: tripError } = await supabase.from("trips").select("*").eq("id", tripId).single();
    if (tripError || !trip) return json({ error: "Trip not found" }, { status: 404 });
    if (profile.role === "driver" && trip.driver_id !== profile.id) {
      return json({ error: "Drivers can only finalize assigned trips" }, { status: 403 });
    }

    const quoted = Number(trip.fare_quoted ?? 0);
    const fareFinal = quoted + Number(waitMinutes) * 0.75 + Number(tip) + Number(adjustment);
    const { data: updated, error: updateError } = await supabase
      .from("trips")
      .update({ status: "complete", completed_at: new Date().toISOString(), fare_final: fareFinal })
      .eq("id", tripId)
      .select("*")
      .single();
    if (updateError) return json({ error: updateError.message }, { status: 400 });

    await supabase.from("trip_events").insert({
      trip_id: tripId,
      actor_id: profile.id,
      actor_role: profile.role,
      event: "status_change",
      from_state: trip.status,
      to_state: "complete",
      payload: { quoted, waitMinutes, tip, adjustment, fareFinal }
    });

    return json({ trip: updated });
  } catch (error) {
    return json({ error: error instanceof Error ? error.message : "Unknown error" }, { status: 500 });
  }
});
