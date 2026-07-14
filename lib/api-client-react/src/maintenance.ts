import { useQuery, useMutation, UseQueryOptions, UseQueryResult, QueryKey } from "@tanstack/react-query";
import { customFetch } from "./custom-fetch";

export interface MaintenanceSchedule {
  id: number;
  equipmentId: number;
  title: string;
  description: string | null;
  frequencyDays: number;
  lastDoneDate: string | null;
  nextDueDate: string;
  notes: string | null;
  isActive: string;
  createdAt: string;
  updatedAt: string;
}

export interface UpcomingMaintenance extends MaintenanceSchedule {
  equipmentLabel: string;
  equipmentCategory: string;
  equipmentSerial: string | null;
}

export interface CreateMaintenancePayload {
  title: string;
  description?: string;
  frequencyDays: number;
  lastDoneDate?: string;
  nextDueDate?: string;
  notes?: string;
}

export interface UpdateMaintenancePayload extends Partial<CreateMaintenancePayload> {
  isActive?: boolean;
}

function withQueryKey<T, E>(query: UseQueryResult<T, E>, queryKey: QueryKey): UseQueryResult<T, E> & { queryKey: QueryKey } {
  return Object.assign(query, { queryKey });
}

// ---- List schedules for one equipment ----
export const getListMaintenanceQueryKey = (equipmentId: number) =>
  [`/api/equipment/${equipmentId}/maintenance`] as const;

export function useListMaintenance(
  equipmentId: number,
  options?: { query?: UseQueryOptions<MaintenanceSchedule[]> }
): UseQueryResult<MaintenanceSchedule[]> & { queryKey: QueryKey } {
  const queryKey = options?.query?.queryKey ?? getListMaintenanceQueryKey(equipmentId);
  const query = useQuery<MaintenanceSchedule[]>({
    queryKey,
    queryFn: ({ signal }) =>
      customFetch<MaintenanceSchedule[]>(`/api/equipment/${equipmentId}/maintenance`, { signal }),
    enabled: !!equipmentId,
    ...options?.query,
  });
  return withQueryKey(query, queryKey);
}

// ---- All upcoming ----
export const getUpcomingMaintenanceQueryKey = () => ["/api/maintenance/upcoming"] as const;

export function useUpcomingMaintenance(
  options?: { query?: UseQueryOptions<UpcomingMaintenance[]> }
): UseQueryResult<UpcomingMaintenance[]> & { queryKey: QueryKey } {
  const queryKey = options?.query?.queryKey ?? getUpcomingMaintenanceQueryKey();
  const query = useQuery<UpcomingMaintenance[]>({
    queryKey,
    queryFn: ({ signal }) =>
      customFetch<UpcomingMaintenance[]>("/api/maintenance/upcoming", { signal }),
    ...options?.query,
  });
  return withQueryKey(query, queryKey);
}

// ---- Create ----
export function useCreateMaintenance() {
  return useMutation({
    mutationFn: ({ equipmentId, data }: { equipmentId: number; data: CreateMaintenancePayload }) =>
      customFetch<MaintenanceSchedule>(`/api/equipment/${equipmentId}/maintenance`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      }),
  });
}

// ---- Update ----
export function useUpdateMaintenance() {
  return useMutation({
    mutationFn: ({ equipmentId, id, data }: { equipmentId: number; id: number; data: UpdateMaintenancePayload }) =>
      customFetch<MaintenanceSchedule>(`/api/equipment/${equipmentId}/maintenance/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      }),
  });
}

// ---- Complete (mark as done) ----
export function useCompleteMaintenance() {
  return useMutation({
    mutationFn: ({ equipmentId, id, doneDate }: { equipmentId: number; id: number; doneDate?: string }) =>
      customFetch<MaintenanceSchedule>(`/api/equipment/${equipmentId}/maintenance/${id}/complete`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ doneDate }),
      }),
  });
}

// ---- Delete ----
export function useDeleteMaintenance() {
  return useMutation({
    mutationFn: ({ equipmentId, id }: { equipmentId: number; id: number }) =>
      customFetch<void>(`/api/equipment/${equipmentId}/maintenance/${id}`, { method: "DELETE" }),
  });
}
