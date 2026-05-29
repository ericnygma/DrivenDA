import { differenceInMinutes, isBefore, parseISO } from "date-fns";
import { z } from "zod";

export const tripStatuses = [
  "draft",
  "pending_assign",
  "sent",
  "accepted",
  "on_way",
  "arrived",
  "picked_up",
  "complete",
  "declined",
  "cancelled",
  "no_show"
] as const;

export const serviceTypes = ["transfer", "hourly", "wait_return"] as const;
export const actorRoles = ["dispatcher", "driver", "admin", "system"] as const;

export const tripStatusSchema = z.enum(tripStatuses);
export const serviceTypeSchema = z.enum(serviceTypes);
export const actorRoleSchema = z.enum(actorRoles);

export type TripStatus = z.infer<typeof tripStatusSchema>;
export type ServiceType = z.infer<typeof serviceTypeSchema>;
export type ActorRole = z.infer<typeof actorRoleSchema>;

export type TripLike = {
  id: string;
  shortId: string;
  status: TripStatus;
  clientId: string;
  driverId?: string | null;
  vehicleId?: string | null;
  scheduledAt: string;
  pickupAddr: string;
  dropAddr: string;
  service: ServiceType;
  pax: number;
  declineCount?: number;
  sentAt?: string | null;
  acceptedAt?: string | null;
  onWayAt?: string | null;
  arrivedAt?: string | null;
  pickedUpAt?: string | null;
  completedAt?: string | null;
  cancelledAt?: string | null;
};

export type TripEvent = {
  tripId: string;
  actorId: string;
  actorRole: ActorRole;
  event:
    | "status_change"
    | "override"
    | "decline"
    | "revert"
    | "geofence_warning"
    | "auto_declined"
    | "note";
  fromState: TripStatus;
  toState: TripStatus;
  reason?: string;
  payload?: Record<string, unknown>;
  createdAt: string;
};

export type TransitionInput = {
  actorId: string;
  actorRole: ActorRole;
  to: TripStatus;
  now: string;
  reason?: string;
  override?: boolean;
  distanceMetersFromPickup?: number;
};

export const tripCreateSchema = z.object({
  clientId: z.string().min(1),
  driverId: z.string().min(1).nullable().optional(),
  vehicleId: z.string().min(1).nullable().optional(),
  scheduledAt: z.string().datetime(),
  pickupAddr: z.string().min(3),
  dropAddr: z.string().min(3),
  service: serviceTypeSchema.default("transfer"),
  waitMinutes: z.number().int().nonnegative().optional(),
  pax: z.number().int().min(1).max(16).default(1),
  flight: z.string().trim().optional(),
  notes: z.string().trim().optional(),
  special: z.array(z.string().trim().min(1)).default([])
});

export const assignmentSchema = z.object({
  tripId: z.string().min(1),
  driverId: z.string().min(1),
  vehicleId: z.string().min(1)
});

export const transitionSchema = z.object({
  tripId: z.string().min(1),
  to: tripStatusSchema,
  reason: z.string().trim().min(3).optional(),
  distanceMetersFromPickup: z.number().nonnegative().optional()
});

export const overrideSchema = transitionSchema.extend({
  reason: z.string().trim().min(3)
});

export const messageSchema = z.object({
  tripId: z.string().min(1),
  body: z.string().trim().min(1).max(2000)
});

const happyPath: TripStatus[] = [
  "draft",
  "pending_assign",
  "sent",
  "accepted",
  "on_way",
  "arrived",
  "picked_up",
  "complete"
];

const timestampByStatus: Partial<Record<TripStatus, keyof TripLike>> = {
  sent: "sentAt",
  accepted: "acceptedAt",
  on_way: "onWayAt",
  arrived: "arrivedAt",
  picked_up: "pickedUpAt",
  complete: "completedAt",
  cancelled: "cancelledAt"
};

export function applyTransition(
  trip: TripLike,
  input: TransitionInput
): { trip: TripLike; event: TripEvent; warnings: TripEvent[] } {
  const to = tripStatusSchema.parse(input.to);
  const actorRole = actorRoleSchema.parse(input.actorRole);

  if (input.override) {
    if (actorRole !== "dispatcher" && actorRole !== "admin") {
      throw new Error("Only dispatchers and admins can override trips");
    }
    if (!input.reason?.trim()) {
      throw new Error("Dispatcher overrides require a reason");
    }
    return completeTransition(trip, input, "override", to);
  }

  if (to === "cancelled" && actorRole === "driver") {
    throw new Error("Drivers cannot cancel trips");
  }

  if (actorRole === "driver" && trip.driverId !== input.actorId) {
    throw new Error("Drivers can only update their assigned trips");
  }

  if (trip.status === "sent" && to === "declined") {
    if (!input.reason?.trim()) {
      throw new Error("Declines require a reason");
    }
    const declined = completeTransition(
      trip,
      input,
      "decline",
      "pending_assign",
      {
        declineCount: (trip.declineCount ?? 0) + 1,
        driverId: null
      }
    );
    return declined;
  }

  if (trip.status === "arrived" && to === "no_show") {
    if (!trip.arrivedAt) {
      throw new Error("No-show requires an arrived timestamp");
    }
    if (differenceInMinutes(parseISO(input.now), parseISO(trip.arrivedAt)) < 10) {
      throw new Error("No-show requires at least 10 minutes at pickup");
    }
    return completeTransition(trip, input, "status_change", to);
  }

  if (!isNextHappyPathStep(trip.status, to)) {
    throw new Error(`Invalid transition: ${trip.status} to ${to}`);
  }

  const result = completeTransition(trip, input, "status_change", to);

  if (to === "arrived" && (input.distanceMetersFromPickup ?? 0) > 500) {
    result.warnings.push({
      tripId: trip.id,
      actorId: input.actorId,
      actorRole,
      event: "geofence_warning",
      fromState: trip.status,
      toState: to,
      payload: { distanceMetersFromPickup: input.distanceMetersFromPickup },
      createdAt: input.now
    });
  }

  return result;
}

function completeTransition(
  trip: TripLike,
  input: TransitionInput,
  event: TripEvent["event"],
  to: TripStatus,
  patch: Partial<TripLike> = {}
): { trip: TripLike; event: TripEvent; warnings: TripEvent[] } {
  const timestampKey = timestampByStatus[to];
  const nextTrip: TripLike = {
    ...trip,
    ...patch,
    status: to,
    ...(timestampKey ? { [timestampKey]: input.now } : {})
  };

  return {
    trip: nextTrip,
    event: {
      tripId: trip.id,
      actorId: input.actorId,
      actorRole: input.actorRole,
      event,
      fromState: trip.status,
      toState: to,
      reason: input.reason,
      createdAt: input.now
    },
    warnings: []
  };
}

function isNextHappyPathStep(from: TripStatus, to: TripStatus): boolean {
  const fromIndex = happyPath.indexOf(from);
  const toIndex = happyPath.indexOf(to);
  return fromIndex >= 0 && toIndex === fromIndex + 1;
}

export function canDriverRevert(input: {
  from: TripStatus;
  to: TripStatus;
  changedAt: string;
  now: string;
}): boolean {
  const fromIndex = happyPath.indexOf(input.from);
  const toIndex = happyPath.indexOf(input.to);
  if (fromIndex < 0 || toIndex !== fromIndex - 1) return false;
  return differenceInMinutes(parseISO(input.now), parseISO(input.changedAt)) <= 2;
}

export type ConflictTrip = {
  id: string;
  vehicleId?: string | null;
  driverId?: string | null;
  scheduledAt: string;
  estimatedMinutes: number;
  status: TripStatus;
};

export function detectVehicleConflicts(
  existingTrips: ConflictTrip[],
  candidate: Pick<ConflictTrip, "vehicleId" | "scheduledAt" | "estimatedMinutes">
): string[] {
  if (!candidate.vehicleId) return [];
  const candidateStart = parseISO(candidate.scheduledAt);
  const candidateEnd = new Date(candidateStart.getTime() + candidate.estimatedMinutes * 60_000);

  return existingTrips
    .filter((trip) => trip.vehicleId === candidate.vehicleId)
    .filter((trip) => !["complete", "cancelled", "declined", "no_show"].includes(trip.status))
    .filter((trip) => {
      const start = parseISO(trip.scheduledAt);
      const end = new Date(start.getTime() + trip.estimatedMinutes * 60_000);
      return isBefore(candidateStart, end) && isBefore(start, candidateEnd);
    })
    .map((trip) => trip.id);
}

export function driverCanSeeTrip(
  trip: Pick<TripLike, "driverId">,
  driverId: string
): boolean {
  return trip.driverId === driverId;
}

export function isDispatcherRole(role: ActorRole): boolean {
  return role === "dispatcher" || role === "admin";
}

export const realtimeChannels = {
  dispatchTrips: "trips:dispatch",
  driverTrips: (driverId: string) => `trips:driver:${driverId}`,
  tripMessages: (tripId: string) => `messages:trip:${tripId}`,
  userNotifications: (userId: string) => `notifications:user:${userId}`
} as const;
