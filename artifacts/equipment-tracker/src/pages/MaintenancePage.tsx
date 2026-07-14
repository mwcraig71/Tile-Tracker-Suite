import { useUpcomingMaintenance } from "@workspace/api-client-react";
import type { UpcomingMaintenance } from "@workspace/api-client-react";
import { useCompleteMaintenance, getUpcomingMaintenanceQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { useLocation } from "wouter";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Wrench, AlertTriangle, Clock, CheckCheck, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

function daysUntil(dateStr: string): number {
  const due = new Date(dateStr);
  const now = new Date();
  return Math.round((due.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
}

function frequencyLabel(days: number): string {
  if (days === 7) return "Weekly";
  if (days === 30) return "Monthly";
  if (days === 90) return "Quarterly";
  if (days === 180) return "Every 6 months";
  if (days === 365) return "Annually";
  return `Every ${days} days`;
}

function StatusBadge({ days }: { days: number }) {
  if (days < 0) return (
    <Badge className="font-mono text-xs rounded-none bg-destructive/10 text-destructive border-destructive/30 gap-1 shrink-0">
      <AlertTriangle className="h-3 w-3" /> OVERDUE {Math.abs(days)}d
    </Badge>
  );
  if (days === 0) return (
    <Badge className="font-mono text-xs rounded-none bg-destructive/10 text-destructive border-destructive/30 gap-1 shrink-0">
      <AlertTriangle className="h-3 w-3" /> DUE TODAY
    </Badge>
  );
  if (days <= 14) return (
    <Badge className="font-mono text-xs rounded-none bg-yellow-500/10 text-yellow-400 border-yellow-500/30 gap-1 shrink-0">
      <Clock className="h-3 w-3" /> DUE IN {days}d
    </Badge>
  );
  if (days <= 30) return (
    <Badge className="font-mono text-xs rounded-none bg-blue-500/10 text-blue-400 border-blue-500/30 gap-1 shrink-0">
      <Clock className="h-3 w-3" /> IN {days}d
    </Badge>
  );
  return (
    <Badge className="font-mono text-xs rounded-none bg-emerald-500/10 text-emerald-400 border-emerald-500/30 gap-1 shrink-0">
      <CheckCheck className="h-3 w-3" /> {days}d away
    </Badge>
  );
}

function CategoryBadge({ category }: { category: string }) {
  const colours: Record<string, string> = {
    Drone: "bg-blue-500/10 text-blue-400 border-blue-500/20",
    "Rope Access": "bg-orange-500/10 text-orange-400 border-orange-500/20",
    Underwater: "bg-cyan-500/10 text-cyan-400 border-cyan-500/20",
    Boat: "bg-indigo-500/10 text-indigo-400 border-indigo-500/20",
  };
  return (
    <Badge className={cn("font-mono text-xs rounded-none shrink-0", colours[category] ?? "bg-muted text-muted-foreground border-border")}>
      {category}
    </Badge>
  );
}

export default function MaintenancePage() {
  const { data: schedules, isLoading } = useUpcomingMaintenance();
  const complete = useCompleteMaintenance();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [, navigate] = useLocation();

  async function handleComplete(s: UpcomingMaintenance) {
    await complete.mutateAsync({ equipmentId: s.equipmentId, id: s.id });
    queryClient.invalidateQueries({ queryKey: getUpcomingMaintenanceQueryKey() });
    toast({ title: "Marked as done", description: `Next due date has been recalculated.` });
  }

  const overdue = schedules?.filter(s => daysUntil(s.nextDueDate) < 0) ?? [];
  const dueSoon = schedules?.filter(s => { const d = daysUntil(s.nextDueDate); return d >= 0 && d <= 30; }) ?? [];
  const upcoming = schedules?.filter(s => daysUntil(s.nextDueDate) > 30) ?? [];

  function Section({ title, items, variant }: { title: string; items: UpcomingMaintenance[]; variant?: "danger" | "warning" }) {
    if (items.length === 0) return null;
    return (
      <div className="border border-border bg-card">
        <div className={cn(
          "px-4 py-2 border-b border-border font-mono text-xs uppercase tracking-widest font-bold",
          variant === "danger" ? "text-destructive" : variant === "warning" ? "text-yellow-400" : "text-primary"
        )}>
          {title} <span className="opacity-60">({items.length})</span>
        </div>
        <div className="divide-y divide-border">
          {items.map(s => {
            const days = daysUntil(s.nextDueDate);
            return (
              <div key={s.id} className="flex items-center gap-3 px-4 py-3">
                <div className="flex-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2 mb-0.5">
                    <span className="font-mono text-sm font-medium truncate">{s.title}</span>
                    <StatusBadge days={days} />
                  </div>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground font-mono">
                    <button
                      className="hover:text-primary transition-colors flex items-center gap-1"
                      onClick={() => navigate(`/equipment/${s.equipmentId}`)}
                    >
                      {s.equipmentLabel}
                      <ChevronRight className="h-3 w-3" />
                    </button>
                    <CategoryBadge category={s.equipmentCategory} />
                    {s.equipmentSerial && <span>SN: {s.equipmentSerial}</span>}
                    <span>{frequencyLabel(s.frequencyDays)}</span>
                    <span>Due: {new Date(s.nextDueDate).toLocaleDateString()}</span>
                  </div>
                  {s.description && <p className="text-xs text-muted-foreground mt-0.5">{s.description}</p>}
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  className="font-mono text-xs uppercase rounded-none gap-1.5 shrink-0 border-emerald-500/30 text-emerald-400 hover:bg-emerald-500/10"
                  onClick={() => handleComplete(s)}
                >
                  <CheckCheck className="h-3.5 w-3.5" /> Done
                </Button>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <div className="p-4 md:p-6 space-y-6 max-w-4xl mx-auto">
      <div className="flex items-center gap-3 mb-2">
        <Wrench className="h-5 w-5 text-primary" />
        <div>
          <h1 className="font-mono text-xl uppercase tracking-wider font-bold text-foreground">
            Maintenance Schedule
          </h1>
          <p className="text-sm text-muted-foreground">Upcoming and overdue maintenance across all equipment.</p>
        </div>
      </div>

      {isLoading && (
        <div className="border border-border bg-card p-8 text-center text-muted-foreground font-mono text-xs">
          Loading schedules…
        </div>
      )}

      {!isLoading && (!schedules || schedules.length === 0) && (
        <div className="border border-border bg-card p-12 text-center">
          <Wrench className="h-8 w-8 text-muted-foreground mx-auto mb-3" />
          <p className="font-mono text-sm text-muted-foreground">No maintenance schedules yet.</p>
          <p className="font-mono text-xs text-muted-foreground mt-1">
            Open any equipment record and add a maintenance schedule.
          </p>
        </div>
      )}

      <Section title="Overdue" items={overdue} variant="danger" />
      <Section title="Due within 30 days" items={dueSoon} variant="warning" />
      <Section title="Upcoming" items={upcoming} />
    </div>
  );
}
