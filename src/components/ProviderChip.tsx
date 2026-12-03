import { logoUrl } from "@/lib/api";
import type { Provider } from "@/lib/types";

/** A streaming service label. `mine` marks a service the user subscribes to. */
export function ProviderChip({ provider, mine = false }: { provider: Provider; mine?: boolean }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border py-0.5 pl-1 pr-2.5 text-xs font-medium ${
        mine ? "border-good/40 bg-good/10 text-ink" : "border-line bg-raised text-muted"
      }`}
    >
      {provider.logoPath ? (
        <img src={logoUrl(provider.logoPath)} alt="" className="h-4 w-4 rounded-full" />
      ) : (
        <span
          className="h-4 w-4 rounded-full"
          style={{ background: provider.color ?? "#6b7280" }}
          aria-hidden
        />
      )}
      {provider.name}
    </span>
  );
}
