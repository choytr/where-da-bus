import type { Arrival, Fleet, Timestamps, Vehicle } from "./types"

/** A bus that has been silent for longer than this isn't shown. */
export const SILENT_AFTER_MS = 5 * 60_000

/** The time on TheBus's clock, given the time on the phone's. */
export function serverNow(reply: Timestamps, phoneNow: Date): Date {
  const phoneIsBehindBy =
    reply.serverTime.getTime() - reply.receivedAt.getTime()
  return new Date(phoneNow.getTime() + phoneIsBehindBy)
}

/** Milliseconds since a bus last reported. */
export function silentFor(vehicle: Vehicle, fleet: Fleet, now: Date): number {
  const elapsed =
    serverNow(fleet, now).getTime() - vehicle.lastMessage.getTime()
  return Math.max(0, elapsed)
}

/** Buses that reported recently, by the time the fleet was received. */
export function reportingVehicles(fleet: Fleet): readonly Vehicle[] {
  return fleet.vehicles.filter(
    vehicle => silentFor(vehicle, fleet, fleet.receivedAt) <= SILENT_AFTER_MS,
  )
}

/** Compares route numbers. TheBus isn't consistent about "w" and "W". */
export function sameRoute(a: string | null, b: string | null): boolean {
  if (a === null || b === null) return false
  return a.trim().toLowerCase() === b.trim().toLowerCase()
}

/**
 * The bus serving an arrival. It may still be finishing an earlier trip, so its
 * number counts as well as its trip.
 */
export function busFor(
  arrival: Arrival,
  vehicles: readonly Vehicle[],
): Vehicle | null {
  const onRoute = vehicles.filter(vehicle =>
    sameRoute(vehicle.route, arrival.route),
  )
  return (
    onRoute.find(vehicle => vehicle.tripId === arrival.tripId) ??
    onRoute.find(vehicle => vehicle.number === arrival.vehicle) ??
    null
  )
}
