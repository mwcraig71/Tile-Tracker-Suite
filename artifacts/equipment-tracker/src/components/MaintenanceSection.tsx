import { useQueryClient } from "@tanstack/react-query";
import { useListMaintenance, useDeleteMaintenance, useCompleteMaintenance, getListMaintenanceQueryKey, getUpcomingMaintenanceQueryKey } from "@workspace/api-client-react";
import type { MaintenanceSchedule } from "@workspace/api-client-react";
import { MaintenanceFormDialog } from "./MaintenanceFormDialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { Wrench, Trash2, CheckCheck, AlertTriangle, Clock } from "lucide-react";
import { cn } from "@/lib/utils";

interface Props {
  equipmentId: number;
}

function frequencyLabel(days: number): string {
  if (days === 7) return "Weekly";
  if (days === 30) return "Monthly";
  if (days === 90) return "Quarterly";
  if (days === 180) return "Every 6 months";
  if (days === 365) return "Annually";
  return `Every ${days} days`;
}

function daysUntil(dateStr: string): number {
  const due = new Date(dateStr);
  const now = new Date();
  return Math.round((due.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
}

function StatusBadge({ schedule }: { schedule: MaintenanceSchedule }) {
  const days = daysUntil(schedule.nextDueDate);
  if (days < 0) return (
    <Badge className="font-mono text-xs rounded-none bg-destructive/10 text-destructive border-destructive/30 gap-1">
      <AlertTriangle className="h-3 w-3" /> OVERDUE {Math.abs(days)}d
    </Badge>
  );
  if (days <= 14) return (
    <Badge className="font-mono text-xs rounded-none bg-yellow-500/10 text-yellow-400 border-yellow-500/30 gap-1">
      <Clock className="h-3 w-3" /> DUE IN {days}d
    </Badge>
  );
  return (
    <Badge className="font-mono text-xs rounded-none bg-emerald-500/10 text-emerald-400 border-emerald-500/30 gap-1">
      <CheckCheck className="h-3 w-3" /> {days}d AWAY
    </Badge>
  );
}

export function MaintenanceSection({ equipmentId }: Props) {
  const { data: schedules, isLoading } = useListMaintenance(equipmentId);
  const deleteSchedule = useDeleteMaintenance();
  const complete = useCompleteMaintenance();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  async function handleDelete(id: number) {
    if (!confirm("Delete this maintenance schedule?")) return;
    await deleteSchedule.mutateAsync({ equipmentId, id });
    queryClient.invalidateQueries({ queryKey: getListMaintenanceQueryKey(equipmentId) });
    queryClient.invalidateQueries({ queryKey: getUpcomingMaintenanceQueryKey() });
    toast({ title: "Schedule deleted" });
  }

  async function handleComplete(schedule: MaintenanceSchedule) {
    await complete.mutateAsync({ equipmentId, id: schedule.id });
    queryClient.invalidateQueries({ queryKey: getListMaintenanceQueryKey(equipmentId) });
    queryClient.invalidateQueries({ queryKey: getUpcomingMaintenanceQueryKey() });
    toast({ title: "Marked as done", description: `Next due date updated.` });
  }

  return (
    <div className="border border-border bg-card">
      <div className="flex items-center justify-between px-4 py-3 border-b border-border">
        <div className="flex items-center gap-2">
          <Wrench className="h-4 w-4 text-primary" />
          <span className="font-mono text-xs uppercase tracking-widest text-primary font-bold">
            Maintenance Schedules
          </span>
          {schedules && schedules.length > 0 && (
            <span className="font-mono text-xs text-muted-foreground">
              {schedules.length} schedule{schedules.length !== 1 ? "s" : ""}
            </span>
          )}
        </div>
        <MaintenanceFormDialog equipmentId={equipmentId} />
      </div>

      {isLoading && (
        <div className="p-6 text-center text-muted-foreground font-mono text-xs">Loading…</div>
      )}

      {!isLoading && (!schedules || schedules.length === 0) && (
        <div className="p-6 text-center text-muted-foreground font-mono text-xs">
          No maintenance schedules — add one to track recurring tasks.
        </div>
      )}

      {schedules && schedules.length > 0 && (
        <div className="divide-y divide-border">
          {schedules.map(schedule => (
            <div key={schedule.id} className={cn("p-4 flex flex-col gap-2", schedule.isActive === "false" && "opacity-50")}>
              <div className="flex items-start justify-between gap-2">
                <div className="flex-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2 mb-1">
                    <span className="font-mono text-sm font-medium">{schedule.title}</span>
                    <StatusBadge schedule={schedule} />
                  </div>
                  {schedule.description && (
                    <p className="text-xs text-muted-foreground">{schedule.description}</p>
                  )}
                  <div className="flex flex-wrap gap-x-4 gap-y-0.5 mt-1 text-xs text-muted-foreground font-mono">
                    <span>{frequencyLabel(schedule.frequencyDays)}</span>
                    {schedule.lastDoneDate && (
                      <span>Last done: {new Date(schedule.lastDoneDate).toLocaleDateString()}</span>
                    )}
                    <span>Next due: {new Date(schedule.nextDueDate).toLocaleDateString()}</span>
                  </div>
                  {schedule.notes && (
                    <p className="text-xs text-muted-foreground mt-1 italic">{schedule.notes}</p>
                  )}
                </div>
                <div className="flex items-center gap-1 flex-shrink-0">
                  <Button
                    variant="ghost"
                    size="sm"
                    className="font-mono text-xs uppercase rounded-none gap-1 h-7 px-2 text-emerald-400 hover:text-emerald-300 hover:bg-emerald-500/10"
                    onClick={() => handleComplete(schedule)}
                    title="Mark as done today"
                  >
                    <CheckCheck className="h-3.5 w-3.5" /> Done
                  </Button>
                  <MaintenanceFormDialog equipmentId={equipmentId} existing={schedule} />
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7 rounded-none text-muted-foreground hover:text-destructive"
                    onClick={() => handleDelete(schedule.id)}
                    title="Delete schedule"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
