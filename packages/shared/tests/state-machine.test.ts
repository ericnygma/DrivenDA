import { describe, expect, it } from "vitest";
import {
  applyTransition,
  canDriverRevert,
  detectVehicleConflicts,
  driverCanSeeTrip,
  tripCreateSchema,
  tripStatusSchema
} from "../src";

const baseTrip = {
  id: "trip-0432",
  shortId: "0432",
  status: "sent" as const,
  driverId: "driver-hollis",
  scheduledAt: "2026-05-08T11:00:00.000Z",
  pickupAddr: "Chelsea SW3",
  dropAddr: "Heathrow T2",
  clientId: "client-ito",
  pax: 1,
  service: "transfer" as const,
  declineCount: 0
};

describe("Driven trip lifecycle", () => {
  it("accepts the happy-path driver transition and stamps the matching timestamp", () => {
    const result = applyTransition(baseTrip, {
      actorId: "driver-hollis",
      actorRole: "driver",
      to: "accepted",
      now: "2026-05-08T09:52:00.000Z"
    });

    expect(result.trip.status).toBe("accepted");
    expect(result.trip.acceptedAt).toBe("2026-05-08T09:52:00.000Z");
    expect(result.event).toMatchObject({
      actorRole: "driver",
      event: "status_change",
      fromState: "sent",
      toState: "accepted"
    });
  });

  it("rejects dispatcher override without a reason", () => {
    expect(() =>
      applyTransition(
        { ...baseTrip, status: "picked_up" },
        {
          actorId: "dispatcher-ramsey",
          actorRole: "dispatcher",
          to: "complete",
          override: true,
          now: "2026-05-08T12:02:00.000Z"
        }
      )
    ).toThrow("Dispatcher overrides require a reason");
  });

  it("returns declined trips to pending assignment and increments decline count", () => {
    const result = applyTransition(baseTrip, {
      actorId: "driver-hollis",
      actorRole: "driver",
      to: "declined",
      reason: "Family emergency",
      now: "2026-05-08T09:53:00.000Z"
    });

    expect(result.trip.status).toBe("pending_assign");
    expect(result.trip.declineCount).toBe(1);
    expect(result.event.event).toBe("decline");
    expect(result.event.reason).toBe("Family emergency");
  });

  it("requires ten minutes at arrived before no-show", () => {
    expect(() =>
      applyTransition(
        {
          ...baseTrip,
          status: "arrived",
          arrivedAt: "2026-05-08T11:08:00.000Z"
        },
        {
          actorId: "driver-hollis",
          actorRole: "driver",
          to: "no_show",
          reason: "Client unreachable",
          now: "2026-05-08T11:14:00.000Z"
        }
      )
    ).toThrow("No-show requires at least 10 minutes at pickup");
  });

  it("allows a driver to revert one step inside the two-minute window", () => {
    expect(
      canDriverRevert({
        from: "arrived",
        to: "on_way",
        changedAt: "2026-05-08T11:08:00.000Z",
        now: "2026-05-08T11:09:30.000Z"
      })
    ).toBe(true);
  });

  it("detects vehicle overlap conflicts at compose time", () => {
    const conflicts = detectVehicleConflicts(
      [
        {
          id: "0432",
          vehicleId: "vehicle-kx72",
          scheduledAt: "2026-05-08T11:00:00.000Z",
          estimatedMinutes: 55,
          status: "accepted"
        }
      ],
      {
        vehicleId: "vehicle-kx72",
        scheduledAt: "2026-05-08T11:30:00.000Z",
        estimatedMinutes: 45
      }
    );

    expect(conflicts).toEqual(["0432"]);
  });

  it("limits driver read access to assigned trips", () => {
    expect(driverCanSeeTrip(baseTrip, "driver-hollis")).toBe(true);
    expect(driverCanSeeTrip(baseTrip, "driver-patel")).toBe(false);
  });

  it("validates public trip creation input", () => {
    const parsed = tripCreateSchema.parse({
      clientId: "client-ito",
      scheduledAt: "2026-05-08T11:00:00.000Z",
      pickupAddr: "Chelsea SW3",
      dropAddr: "Heathrow T2",
      service: "transfer",
      pax: 1
    });

    expect(parsed.pax).toBe(1);
    expect(tripStatusSchema.parse("picked_up")).toBe("picked_up");
  });
});
