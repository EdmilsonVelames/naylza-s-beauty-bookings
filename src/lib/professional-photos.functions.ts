import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

/** Signed URLs of the profile photo each active professional uses on her own account. */
export const professionalAvatarUrls = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async () => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: pros, error } = await supabaseAdmin.from("professionals").select("id, user_id").eq("active", true).not("user_id", "is", null);
    if (error) throw new Error("Não foi possível carregar as fotos.");
    const ids = pros.map((p) => p.user_id!) ;
    if (!ids.length) return {} as Record<string, string>;
    const { data: profiles } = await supabaseAdmin.from("profiles").select("id, avatar_url").in("id", ids);
    const out: Record<string, string> = {};
    for (const p of pros) {
      const path = profiles?.find((r) => r.id === p.user_id)?.avatar_url;
      if (!path) continue;
      const { data } = await supabaseAdmin.storage.from("avatars").createSignedUrl(path, 3600);
      if (data?.signedUrl) out[p.id] = data.signedUrl;
    }
    return out;
  });
