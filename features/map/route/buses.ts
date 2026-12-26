import type { RouteDirection } from "@/data/gtfs/types"
import type { Arrival, Fleet, Vehicle } from "@/data/thebus"
import {
  SILENT_AFTER_MS,
  busFor,
  sameRoute,
  silentFor,
} from "@/data/thebus/fleet"
import { adherenceOf } from "../markers/adherence"
import { goesInDirection } from "./direction"

export type BusOnMap = {
  readonly vehicle: Vehicle
  /** Milliseconds since it last reported. */
  readonly silentMs: number
}

type Shown = {
  readonly routeNumber: string | null
  /** Null while it is loading, and then every bus on the route is drawn. */
  readonly direction: RouteDirection | null
  readonly directions: readonly RouteDirection[]
  readonly arrival: Arrival | null
}

/**
 * The buses to draw, and which of them serves the selected arrival. That one
 * is drawn even if it is still finishing a trip in the other direction.
 */
export function busesToShow(
  fleet: Fleet,
  phoneNow: Date,
  { routeNumber, direction, directions, arrival }: Shown,
): { buses: readonly BusOnMap[]; arrivalBus: BusOnMap | null } {
  // The clock only ticks now and then, so the fleet can be newer.
  const now = phoneNow > fleet.receivedAt ? phoneNow : fleet.receivedAt
  const reporting = fleet.vehicles
    .map(vehicle => ({ vehicle, silentMs: silentFor(vehicle, fleet, now) }))
    .filter(({ silentMs }) => silentMs <= SILENT_AFTER_MS)
    .sort((a, b) => a.silentMs - b.silentMs)

  const serving =
    arrival === null
      ? null
      : busFor(
          arrival,
          reporting.map(({ vehicle }) => vehicle),
        )
  const seen = new Set<string>()
  const buses = reporting.filter(({ vehicle }) => {
    const isShown =
      vehicle === serving ||
      (sameRoute(vehicle.route, routeNumber) &&
        (direction === null ||
          goesInDirection(vehicle.headsign, direction, directions)))
    // TheBus sometimes lists a bus twice.
    if (!isShown || seen.has(vehicle.number)) return false
    seen.add(vehicle.number)
    return true
  })
  const arrivalBus =
    buses.find(({ vehicle }) => vehicle.number === serving?.number) ?? null
  return { buses, arrivalBus }
}

/** For the route's heading, like "3 buses · 1 late". */
export function countBuses(buses: readonly BusOnMap[]): string {
  if (buses.length === 0) return "No buses running"
  const total = `${buses.length} ${buses.length === 1 ? "bus" : "buses"}`
  const late = buses.filter(
    ({ vehicle }) => adherenceOf(vehicle.adherence) === "late",
  ).length
  return late === 0 ? total : `${total} · ${late} late`
}
