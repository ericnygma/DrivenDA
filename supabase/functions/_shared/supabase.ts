import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.8";

export function serviceClient() {
  const url = Deno.env.get("SUPABASE_URL");
  const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !key) throw new Error("Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY");
  return createClient(url, key, {
    auth: {
      persistSession: false,
      autoRefreshToken: false
    }
  });
}

export async function getActor(req: Request) {
  const authHeader = req.headers.get("authorization") ?? "";
  const token = authHeader.replace("Bearer ", "");
  if (!token) throw new Error("Missing authorization bearer token");
  const supabase = serviceClient();
  const { data, error } = await supabase.auth.getUser(token);
  if (error || !data.user) throw new Error("Invalid authorization bearer token");
  const { data: profile, error: profileError } = await supabase
    .from("users")
    .select("id, role, display_name")
    .eq("id", data.user.id)
    .single();
  if (profileError || !profile) throw new Error("Missing Driven user profile");
  return { supabase, user: data.user, profile };
}
