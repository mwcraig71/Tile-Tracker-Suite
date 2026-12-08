// The way back to the Gateway's app list, drawn like the Gateway starter's
// AppShell link ("‹ All apps"). It sits above the Replit app, whose source
// stays unchanged; app.css shrinks the app's h-screen to the space left.
import { useEffect, useState } from "react";
import { ChevronLeft } from "lucide-react";

export function GatewayBar() {
  const [gatewayUrl, setGatewayUrl] = useState<string | null>(null);
  useEffect(() => {
    fetch("/api/everyapp/gateway")
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { gatewayUrl?: string | null } | null) => setGatewayUrl(d?.gatewayUrl ?? null))
      .catch(() => {});
  }, []);
  if (!gatewayUrl) return null;
  return (
    <header className="shrink-0 border-b bg-card">
      <div className="flex h-10 items-center px-4">
        <a
          href={gatewayUrl}
          className="inline-flex items-center gap-1 text-sm text-muted-foreground transition-colors hover:text-foreground"
        >
          <ChevronLeft className="size-4" aria-hidden />
          All apps
        </a>
      </div>
    </header>
  );
}
