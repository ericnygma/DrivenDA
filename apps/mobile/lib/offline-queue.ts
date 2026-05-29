import type { TripStatus } from "@driven/shared";

export type QueuedStatusUpdate = {
  id: string;
  tripId: string;
  to: TripStatus;
  reason?: string;
  createdAt: string;
  syncedAt: string | null;
};

export type QueuedMessage = {
  id: string;
  tripId: string;
  body: string;
  createdAt: string;
  syncedAt: string | null;
};

export type DriverOfflineSnapshot = {
  activeTripId: string | null;
  cachedTripIds: string[];
  queuedStatusUpdates: QueuedStatusUpdate[];
  queuedMessages: QueuedMessage[];
  offlineSince: string | null;
};

export const initialOfflineSnapshot: DriverOfflineSnapshot = {
  activeTripId: "trip-0432",
  cachedTripIds: ["trip-0432", "trip-0433", "trip-0434", "trip-0435"],
  queuedStatusUpdates: [],
  queuedMessages: [],
  offlineSince: null
};

export function queueStatusUpdate(
  snapshot: DriverOfflineSnapshot,
  update: Omit<QueuedStatusUpdate, "id" | "createdAt" | "syncedAt">
): DriverOfflineSnapshot {
  return {
    ...snapshot,
    queuedStatusUpdates: [
      ...snapshot.queuedStatusUpdates,
      {
        ...update,
        id: `status-${Date.now()}`,
        createdAt: new Date().toISOString(),
        syncedAt: null
      }
    ]
  };
}

export function queueMessage(
  snapshot: DriverOfflineSnapshot,
  message: Omit<QueuedMessage, "id" | "createdAt" | "syncedAt">
): DriverOfflineSnapshot {
  return {
    ...snapshot,
    queuedMessages: [
      ...snapshot.queuedMessages,
      {
        ...message,
        id: `message-${Date.now()}`,
        createdAt: new Date().toISOString(),
        syncedAt: null
      }
    ]
  };
}

export function markQueueSynced(snapshot: DriverOfflineSnapshot, now = new Date().toISOString()): DriverOfflineSnapshot {
  return {
    ...snapshot,
    queuedStatusUpdates: snapshot.queuedStatusUpdates.map((item) => ({ ...item, syncedAt: item.syncedAt ?? now })),
    queuedMessages: snapshot.queuedMessages.map((item) => ({ ...item, syncedAt: item.syncedAt ?? now }))
  };
}
