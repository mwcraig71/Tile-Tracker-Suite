import * as React from "react";
import { Link, useLocation } from "wouter";
import { LogOut, Map, LayoutDashboard, Server, Settings, ScanLine, Wrench } from "lucide-react";
import { cn } from "@/lib/utils";
import { setAppKey } from "@/lib/app-key";

interface SidebarLayoutProps {
  children: React.ReactNode;
}

const navigation = [
  { name: "Dashboard", href: "/", icon: LayoutDashboard },
  { name: "Map View", href: "/map", icon: Map },
  { name: "Equipment", href: "/equipment", icon: Server },
  { name: "Maintenance", href: "/maintenance", icon: Wrench },
  { name: "Scanner", href: "/scanner", icon: ScanLine },
  { name: "Settings", href: "/settings", icon: Settings },
];

const API_BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

function LogoutButton({ compact = false }: { compact?: boolean }) {
  const [loggingOut, setLoggingOut] = React.useState(false);
  const [error, setError] = React.useState(false);

  const handleLogout = async () => {
    setLoggingOut(true);
    setError(false);
    try {
      const response = await fetch(`${API_BASE}/api/auth/logout`, {
        method: "POST",
        credentials: "include",
      });
      if (!response.ok) throw new Error("Could not sign out.");
      setAppKey(null);
      window.location.reload();
    } catch {
      setError(true);
      setLoggingOut(false);
    }
  };

  return (
    <div className="flex items-center gap-2">
      {error && <span className="font-mono text-[10px] text-destructive">Sign out failed</span>}
      <button
        type="button"
        onClick={handleLogout}
        disabled={loggingOut}
        aria-label="Log out"
        data-testid="button-log-out"
        className={cn(
          "flex items-center justify-center gap-2 border border-border text-muted-foreground transition-colors hover:border-primary/50 hover:bg-secondary hover:text-foreground disabled:cursor-wait disabled:opacity-60",
          compact ? "h-8 w-8" : "h-8 px-2.5",
        )}
      >
        {loggingOut ? (
          <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-current border-t-transparent" />
        ) : (
          <LogOut className="h-3.5 w-3.5" />
        )}
        {!compact && <span className="font-mono text-[10px] uppercase tracking-wider">Log out</span>}
      </button>
    </div>
  );
}

export function SidebarLayout({ children }: SidebarLayoutProps) {
  const [location] = useLocation();

  return (
    <div className="flex h-screen bg-background overflow-hidden selection:bg-primary/20">
      {/* Desktop sidebar */}
      <div className="hidden md:flex w-64 border-r bg-card flex-col h-full flex-shrink-0">
        <div className="h-16 flex items-center justify-between gap-3 px-6 border-b">
          <div className="flex items-center gap-2 text-primary font-bold text-lg uppercase tracking-wider">
            <div className="w-4 h-4 bg-primary rounded-sm" />
            FieldTrack
          </div>
          <LogoutButton compact />
        </div>
        <nav className="flex-1 overflow-y-auto py-4 px-3 space-y-1">
          {navigation.map((item) => {
            const isActive = item.href === "/" ? location === "/" : location.startsWith(item.href);
            return (
              <Link
                key={item.name}
                href={item.href}
                data-testid={`nav-${item.name.toLowerCase().replace(/\s+/g, "-")}`}
                className={cn(
                  "flex items-center gap-3 px-3 py-2 rounded-md text-sm font-medium transition-colors",
                  isActive
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:bg-secondary hover:text-foreground"
                )}
              >
                <item.icon className="h-4 w-4" />
                {item.name}
              </Link>
            );
          })}
        </nav>
      </div>

      {/* Main content */}
      <div className="flex-1 flex flex-col h-full min-w-0 overflow-hidden">
        {/* Mobile header */}
        <div className="md:hidden flex items-center justify-between gap-3 px-4 h-12 border-b bg-card flex-shrink-0">
          <div className="flex items-center gap-2 text-primary font-bold text-base uppercase tracking-wider">
            <div className="w-3 h-3 bg-primary rounded-sm" />
            FieldTrack
          </div>
          <LogoutButton compact />
        </div>

        <main className="flex-1 overflow-y-auto">
          {children}
        </main>

        {/* Mobile bottom nav */}
        <nav className="md:hidden flex border-t bg-card flex-shrink-0" data-testid="mobile-bottom-nav">
          {navigation.map((item) => {
            const isActive = item.href === "/" ? location === "/" : location.startsWith(item.href);
            return (
              <Link
                key={item.name}
                href={item.href}
                data-testid={`mobile-nav-${item.name.toLowerCase().replace(/\s+/g, "-")}`}
                className={cn(
                  "flex-1 flex flex-col items-center justify-center gap-1 py-2 text-[10px] font-mono uppercase tracking-wider transition-colors",
                  isActive ? "text-primary" : "text-muted-foreground"
                )}
              >
                <item.icon className={cn("h-5 w-5", isActive && "text-primary")} />
                {item.name.replace(" ", "\n")}
              </Link>
            );
          })}
        </nav>
      </div>
    </div>
  );
}
