import { UserRound } from "lucide-react";
import { useState } from "react";
import { useSalonImageUrl } from "@/lib/images";
import { cn } from "@/lib/utils";

/** Salon-managed photo, never a private account avatar. */
export function ProfessionalPhoto({ path, name, className }: { path?: string | null; name: string; className?: string }) {
  const { data: url } = useSalonImageUrl(path);
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  return (
    <span className={cn("flex size-14 shrink-0 items-center justify-center overflow-hidden rounded-full bg-secondary text-muted-foreground", className)}>
      {url && url !== failedUrl ? (
        <img src={url} alt={`Foto de ${name}`} width={80} height={80} className="size-full object-cover" loading="lazy" onError={() => setFailedUrl(url)} />
      ) : <UserRound className="size-6" aria-hidden="true" />}
    </span>
  );
}