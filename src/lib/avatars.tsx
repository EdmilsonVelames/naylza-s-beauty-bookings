import { useQuery } from "@tanstack/react-query";
import { UserRound } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { cn } from "@/lib/utils";

const BUCKET = "avatars";

/** Uploads the signed-in user's photo and returns its storage path. */
export async function uploadAvatar(file: File, userId: string) {
  const ext = file.name.split(".").pop()?.toLowerCase() || "jpg";
  const path = `${userId}/${crypto.randomUUID()}.${ext}`;
  const { error } = await supabase.storage.from(BUCKET).upload(path, file, { contentType: file.type, upsert: false });
  if (error) throw error;
  return path;
}

export function Avatar({ path, alt, className }: { path: string | null | undefined; alt: string; className?: string }) {
  const { data: url } = useQuery({
    queryKey: ["avatar", path],
    enabled: Boolean(path),
    staleTime: 50 * 60_000,
    queryFn: async () => {
      const { data, error } = await supabase.storage.from(BUCKET).createSignedUrl(path!, 3600);
      if (error) throw error;
      return data.signedUrl;
    },
  });
  const base = cn("size-12 shrink-0 rounded-full", className);
  if (!path || !url) {
    return (
      <div className={cn(base, "flex items-center justify-center bg-secondary text-muted-foreground")} aria-label={alt}>
        <UserRound className="size-1/2" />
      </div>
    );
  }
  return <img src={url} alt={alt} className={cn(base, "object-cover")} loading="lazy" />;
}
