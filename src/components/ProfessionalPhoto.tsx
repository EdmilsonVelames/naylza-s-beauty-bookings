import { UserRound } from "lucide-react";
import { useState } from "react";
import { useSalonImageUrl } from "@/lib/images";
import { cn } from "@/lib/utils";

/** Professional photo: her own account photo when she has one, otherwise the salon-managed photo. */
export function ProfessionalPhoto({ path, name, className, avatarUrl }: { path?: string | null; name: string; className?: string; avatarUrl?: string | null | undefined }) {
  const { data: salonUrl } = useSalonImageUrl(avatarUrl ? null : path);
  const url = avatarUrl || salonUrl;
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  return (
    <span className={cn("flex size-14 shrink-0 items-center justify-center overflow-hidden rounded-full bg-secondary text-muted-foreground", className)}>
      {url && url !== failedUrl ? (
        <img src={url} alt={`Foto de ${name}`} width={80} height={80} className="size-full object-cover" loading="lazy" onError={() => setFailedUrl(url)} />
      ) : <UserRound className="size-6" aria-hidden="true" />}
    </span>
  );
}