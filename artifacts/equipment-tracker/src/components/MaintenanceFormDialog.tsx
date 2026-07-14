import { useState, useEffect } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useCreateMaintenance, useUpdateMaintenance } from "@workspace/api-client-react";
import type { MaintenanceSchedule } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { Plus, Pencil } from "lucide-react";
import { getListMaintenanceQueryKey, getUpcomingMaintenanceQueryKey } from "@workspace/api-client-react";

const FREQUENCY_PRESETS = [
  { label: "Weekly (7 days)", value: "7" },
  { label: "Monthly (30 days)", value: "30" },
  { label: "Quarterly (90 days)", value: "90" },
  { label: "Every 6 months (180 days)", value: "180" },
  { label: "Annually (365 days)", value: "365" },
  { label: "Custom…", value: "custom" },
];

const schema = z.object({
  title: z.string().min(1, "Title is required"),
  description: z.string().optional(),
  frequencyPreset: z.string().min(1, "Frequency is required"),
  customDays: z.string().optional(),
  lastDoneDate: z.string().optional(),
  nextDueDate: z.string().optional(),
  notes: z.string().optional(),
});

type FormValues = z.infer<typeof schema>;

interface Props {
  equipmentId: number;
  existing?: MaintenanceSchedule;
  onClose?: () => void;
}

function daysToPreset(days: number): string {
  const match = FREQUENCY_PRESETS.find(p => p.value === String(days));
  return match ? match.value : "custom";
}

export function MaintenanceFormDialog({ equipmentId, existing, onClose }: Props) {
  const [open, setOpen] = useState(false);
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const create = useCreateMaintenance();
  const update = useUpdateMaintenance();
  const isEdit = !!existing;

  const existingPreset = existing ? daysToPreset(existing.frequencyDays) : "180";

  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      title: existing?.title ?? "",
      description: existing?.description ?? "",
      frequencyPreset: existingPreset,
      customDays: existingPreset === "custom" ? String(existing?.frequencyDays) : "",
      lastDoneDate: existing?.lastDoneDate ? existing.lastDoneDate.slice(0, 10) : "",
      nextDueDate: existing?.nextDueDate ? existing.nextDueDate.slice(0, 10) : "",
      notes: existing?.notes ?? "",
    },
  });

  const selectedPreset = form.watch("frequencyPreset");

  useEffect(() => {
    if (!open && !isEdit) form.reset();
  }, [open, isEdit, form]);

  async function onSubmit(values: FormValues) {
    const frequencyDays = values.frequencyPreset === "custom"
      ? Number(values.customDays)
      : Number(values.frequencyPreset);

    if (!frequencyDays || frequencyDays < 1) {
      form.setError("customDays", { message: "Enter a valid number of days." });
      return;
    }

    const payload = {
      title: values.title,
      description: values.description || undefined,
      frequencyDays,
      lastDoneDate: values.lastDoneDate || undefined,
      nextDueDate: values.nextDueDate || undefined,
      notes: values.notes || undefined,
    };

    try {
      if (isEdit && existing) {
        await update.mutateAsync({ equipmentId, id: existing.id, data: payload });
        toast({ title: "Schedule updated" });
      } else {
        await create.mutateAsync({ equipmentId, data: payload });
        toast({ title: "Maintenance schedule added" });
      }
      queryClient.invalidateQueries({ queryKey: getListMaintenanceQueryKey(equipmentId) });
      queryClient.invalidateQueries({ queryKey: getUpcomingMaintenanceQueryKey() });
      setOpen(false);
      onClose?.();
    } catch {
      toast({ title: "Error", description: "Failed to save schedule.", variant: "destructive" });
    }
  }

  const isPending = create.isPending || update.isPending;

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {isEdit ? (
          <Button variant="ghost" size="icon" className="h-7 w-7 rounded-none text-muted-foreground hover:text-foreground" title="Edit schedule">
            <Pencil className="h-3.5 w-3.5" />
          </Button>
        ) : (
          <Button variant="outline" size="sm" className="font-mono text-xs uppercase tracking-wider rounded-none gap-1.5 border-primary/30 hover:text-primary">
            <Plus className="h-3.5 w-3.5" /> Add Schedule
          </Button>
        )}
      </DialogTrigger>

      <DialogContent className="sm:max-w-[480px] border-primary/20 rounded-none bg-card">
        <DialogHeader>
          <DialogTitle className="font-mono text-primary uppercase tracking-wider text-sm">
            {isEdit ? "Edit Maintenance Schedule" : "Add Maintenance Schedule"}
          </DialogTitle>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <FormField
              control={form.control}
              name="title"
              render={({ field }) => (
                <FormItem>
                  <FormLabel className="font-mono text-xs uppercase">Task Name *</FormLabel>
                  <FormControl>
                    <Input placeholder="e.g. 6-month regulator service" className="font-mono text-sm bg-background rounded-none border-border" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="description"
              render={({ field }) => (
                <FormItem>
                  <FormLabel className="font-mono text-xs uppercase">Description</FormLabel>
                  <FormControl>
                    <Textarea placeholder="What needs to be done?" className="font-mono text-sm bg-background rounded-none border-border resize-none" rows={2} {...field} />
                  </FormControl>
                </FormItem>
              )}
            />

            <div className="grid grid-cols-2 gap-3">
              <FormField
                control={form.control}
                name="frequencyPreset"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="font-mono text-xs uppercase">Frequency *</FormLabel>
                    <Select onValueChange={field.onChange} value={field.value}>
                      <FormControl>
                        <SelectTrigger className="font-mono text-sm bg-background rounded-none border-border">
                          <SelectValue />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent className="rounded-none font-mono">
                        {FREQUENCY_PRESETS.map(p => (
                          <SelectItem key={p.value} value={p.value} className="font-mono text-sm">{p.label}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />

              {selectedPreset === "custom" && (
                <FormField
                  control={form.control}
                  name="customDays"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="font-mono text-xs uppercase">Days *</FormLabel>
                      <FormControl>
                        <Input type="number" min={1} placeholder="e.g. 60" className="font-mono text-sm bg-background rounded-none border-border" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              )}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <FormField
                control={form.control}
                name="lastDoneDate"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="font-mono text-xs uppercase">Last Done</FormLabel>
                    <FormControl>
                      <Input type="date" className="font-mono text-sm bg-background rounded-none border-border" {...field} />
                    </FormControl>
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="nextDueDate"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="font-mono text-xs uppercase">Next Due</FormLabel>
                    <FormControl>
                      <Input type="date" className="font-mono text-sm bg-background rounded-none border-border" {...field} />
                    </FormControl>
                  </FormItem>
                )}
              />
            </div>

            <FormField
              control={form.control}
              name="notes"
              render={({ field }) => (
                <FormItem>
                  <FormLabel className="font-mono text-xs uppercase">Notes</FormLabel>
                  <FormControl>
                    <Textarea placeholder="Any additional notes…" className="font-mono text-sm bg-background rounded-none border-border resize-none" rows={2} {...field} />
                  </FormControl>
                </FormItem>
              )}
            />

            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="ghost" className="font-mono text-xs uppercase rounded-none" onClick={() => setOpen(false)}>Cancel</Button>
              <Button type="submit" disabled={isPending} className="font-mono text-xs uppercase rounded-none">
                {isPending ? "Saving…" : isEdit ? "Update" : "Add Schedule"}
              </Button>
            </div>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
