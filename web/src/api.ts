import { notifyManager, QueryClient, useMutation, useQuery } from '@tanstack/react-query';
import type {
  Gear,
  GearInput,
  PackingList,
  Place,
  PlaceInput,
  TripInput,
} from '../../server/src/schemas.ts';

export type { Gear, GearInput, Place, TripInput };

export interface Trip {
  id: number;
  name: string;
  startDate: string;
  plan: TripInput;
  source: PackingList['source'];
  summary: string;
  checks: string[];
  gaps: string[];
  leftBehind: { gearId: number; reason: string }[];
  items: { gearId: number; reason: string; packed: boolean }[];
}

export const queryClient = new QueryClient();
// Ticks must reach the checkbox before the next paint, or it flickers back for a frame.
notifyManager.setScheduler(queueMicrotask);

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  const response = await fetch(`/api/${path}`, {
    method,
    headers: body === undefined ? {} : { 'content-type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  }).catch(() => {
    throw new Error('Cannot reach the gearcheck server. Check that it is running, then try again.');
  });
  const text = await response.text();
  if (response.ok) return (text ? JSON.parse(text) : undefined) as T;
  let message: unknown;
  try {
    message = JSON.parse(text).message;
  } catch {
    // A proxy or crash page, not an answer from the API.
  }
  throw new Error(
    Array.isArray(message)
      ? message.map((m: string) => m.replace(/^[\w.]+: /, '')).join('. ')
      : typeof message === 'string'
        ? message
        : 'The gearcheck server had a problem. Try again.',
  );
}

export const useGear = () =>
  useQuery({ queryKey: ['gear'], queryFn: () => request<Gear[]>('GET', 'gear') });
export const usePlaces = () =>
  useQuery({ queryKey: ['places'], queryFn: () => request<Place[]>('GET', 'places') });
export const useTrips = () =>
  useQuery({ queryKey: ['trips'], queryFn: () => request<Trip[]>('GET', 'trips') });
export const useModel = () =>
  useQuery({
    queryKey: ['model'],
    queryFn: () => request<{ model: { model: string; host: string } | null }>('GET', 'trips/model'),
    staleTime: Infinity,
  });

/**
 * Trips describe gear and gear points at places, so any change refreshes all of them.
 * Not awaited: fresh data can unmount the screen that made the change before its own callback runs.
 */
const refresh = () => void queryClient.invalidateQueries();
/** For a new trip, whose page needs the trip to be loaded already. */
const refreshFirst = () => queryClient.invalidateQueries();

export const useSaveGear = () =>
  useMutation({
    mutationFn: ({ id, ...input }: GearInput & { id?: number }) =>
      request<Gear>(id ? 'PUT' : 'POST', id ? `gear/${id}` : 'gear', input),
    onSuccess: refresh,
  });
export const useDeleteGear = () =>
  useMutation({
    mutationFn: (id: number) => request<void>('DELETE', `gear/${id}`),
    onSuccess: refresh,
  });
export const useMoveGear = () =>
  useMutation({
    mutationFn: (input: { gearIds: number[]; placeId: number | null }) =>
      request<void>('POST', 'gear/move', input),
    onSuccess: refresh,
  });

export interface ImportResult {
  added: number;
  skipped: number;
  errors: { line: number; message: string }[];
}
export const useImport = () =>
  useMutation({
    mutationFn: (csv: string) => request<ImportResult>('POST', 'gear/import', { csv }),
    onSuccess: refresh,
  });

export const useSavePlace = () =>
  useMutation({
    mutationFn: ({ id, ...input }: PlaceInput & { id?: number }) =>
      request<Place>(id ? 'PUT' : 'POST', id ? `places/${id}` : 'places', input),
    onSuccess: refresh,
  });
export const useDeletePlace = () =>
  useMutation({
    mutationFn: (id: number) => request<void>('DELETE', `places/${id}`),
    onSuccess: refresh,
  });

export const useCreateTrip = () =>
  useMutation({
    mutationFn: (input: TripInput) => request<Trip>('POST', 'trips', input),
    onSuccess: refreshFirst,
  });
export const useRemakeTrip = () =>
  useMutation({
    mutationFn: (id: number) => request<Trip>('POST', `trips/${id}/remake`),
    onSuccess: refreshFirst,
  });
export const useDeleteTrip = () =>
  useMutation({
    mutationFn: (id: number) => request<void>('DELETE', `trips/${id}`),
    onSuccess: refresh,
  });
export const useAddItem = (tripId: number) =>
  useMutation({
    mutationFn: (item: { gearId: number; reason?: string; packed?: boolean }) =>
      request<Trip>('POST', `trips/${tripId}/items`, item),
    onSuccess: refresh,
  });
export const useRemoveItem = (tripId: number) =>
  useMutation({
    mutationFn: (gearId: number) => request<Trip>('DELETE', `trips/${tripId}/items/${gearId}`),
    onSuccess: refresh,
  });

/** Ticks show at once. The server's copy is fetched after the last tick in a quick run lands. */
export const usePackItem = (tripId: number) => {
  const show = (gearId: number, packed: boolean) =>
    queryClient.setQueryData<Trip[]>(['trips'], (trips) =>
      trips?.map((trip) =>
        trip.id === tripId
          ? { ...trip, items: trip.items.map((i) => (i.gearId === gearId ? { ...i, packed } : i)) }
          : trip,
      ),
    );
  return useMutation({
    mutationKey: ['pack'],
    mutationFn: ({ gearId, packed }: { gearId: number; packed: boolean }) =>
      request<Trip>('PUT', `trips/${tripId}/items/${gearId}`, { packed }),
    onMutate: async ({ gearId, packed }) => {
      show(gearId, packed);
      await queryClient.cancelQueries({ queryKey: ['trips'] }, { revert: false });
    },
    onError: (_error, { gearId, packed }) => show(gearId, !packed),
    onSettled: () => {
      if (queryClient.isMutating({ mutationKey: ['pack'] }) === 1)
        void queryClient.invalidateQueries({ queryKey: ['trips'] });
    },
  });
};
