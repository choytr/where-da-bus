import { useCallback, useMemo } from "react"
import { useGtfsQueries } from "@/data/gtfs/queries"
import type {
  RouteDirection,
  RouteSummary,
  StopWithDistance,
} from "@/data/gtfs/types"
import type { TheBusClient } from "@/data/thebus"
import type { RequestOptions } from "@/data/thebus/client"
import { useLiveData } from "@/data/thebus/useLiveData"
import { metersBetween, type Coords } from "@/lib/distance"
import { useNow } from "@/lib/useNow"
import { useQuery } from "@/lib/useQuery"
import type { Selection } from "../selection"
import { busesToShow, countBuses, type BusOnMap } from "./buses"
import { goesInDirection } from "./direction"
import { nextStopAlong } from "./nextStop"

const POLL_MS = 60_000
const TICK_MS = 30_000

const NO_LINE: readonly Coords[] = []
const NO_DIRECTIONS: readonly RouteDirection[] = []

export type BusStatus = { readonly text: string; readonly failed: boolean }

/** The route on the map. */
export type RouteLayer = {
  readonly status: "idle" | "loading" | "ready" | "failed"
  readonly route: RouteSummary | null
  readonly direction: RouteDirection | null
  readonly canFlip: boolean
  /** In the order of the route, so a loop can have the same stop twice. */
  readonly stops: readonly StopWithDistance[]
  /** The road it runs on. Empty if there is nothing to draw. */
  readonly line: readonly Coords[]
  readonly buses: readonly BusOnMap[]
  readonly busStatus: BusStatus
  /** The bus whose popup is open. */
  readonly selectedBus: BusOnMap | null
  readonly nextStop: StopWithDistance | null
  /** The bus of the selected arrival. */
  readonly arrivalBus: BusOnMap | null
  /** The selected arrival should have a bus, but it isn't reporting. */
  readonly isArrivalBusMissing: boolean
}

/** Loads whatever the selected route needs, and nothing without one. */
export function useRouteLayer(
  client: TheBusClient,
  { mode, arrival, busNumber }: Selection,
  anchor: Coords,
): RouteLayer {
  const { routeById, routeDirections, shapeById } = useGtfsQueries()
  const { status, data } = useQuery(mode?.routeId ?? null, routeId =>
    Promise.all([routeById(routeId), routeDirections(routeId)]),
  )
  const [route, directions] = data ?? [null, NO_DIRECTIONS]
  const lastIndex = directions.length - 1
  const direction =
    directions[Math.min(mode?.directionIndex ?? 0, lastIndex)] ?? null

  const stops = useMemo(
    () =>
      (direction?.stops ?? []).map(stop => ({
        ...stop,
        meters: metersBetween(anchor, stop),
      })),
    [direction, anchor],
  )

  // An arrival can take another road than most buses on the route.
  const shapeId = arrival?.shape ?? direction?.shapeId ?? null
  const shape = useQuery(shapeId, shapeById)
  const line =
    (shape.status === "failed" ? null : (shape.data ?? shape.latest)) ?? NO_LINE

  // The reply has every bus on the island, so another route needs no new one.
  const loadFleet = useCallback(
    (options: RequestOptions) => client.vehicles(options),
    [client],
  )
  const { data: fleet, failure } = useLiveData(
    mode === null ? null : loadFleet,
    POLL_MS,
  )
  const now = useNow(TICK_MS)
  const routeNumber = route?.short_name ?? null
  const { buses, arrivalBus } = useMemo(
    () =>
      fleet === null
        ? { buses: [], arrivalBus: null }
        : busesToShow(fleet, now, {
            routeNumber,
            direction,
            directions,
            arrival,
          }),
    [fleet, now, routeNumber, direction, directions, arrival],
  )

  const selectedBus =
    buses.find(({ vehicle }) => vehicle.number === busNumber) ?? null
  const nextStop = useMemo(() => {
    if (selectedBus === null || direction === null) return null
    const { headsign, position } = selectedBus.vehicle
    if (!goesInDirection(headsign, direction, directions)) return null
    return nextStopAlong(line, stops, position)
  }, [selectedBus, direction, directions, line, stops])

  const isLoading = fleet === null || status === "loading"

  return {
    status,
    route,
    direction,
    canFlip: directions.length > 1,
    stops,
    line,
    buses,
    busStatus: describeBuses(buses, isLoading, failure !== null),
    selectedBus,
    nextStop,
    arrivalBus,
    isArrivalBusMissing:
      fleet !== null &&
      arrival !== null &&
      arrival.estimate === "live" &&
      arrival.vehicle !== null &&
      arrivalBus === null,
  }
}

/** Buses that are drawn count, even if the last request failed. */
function describeBuses(
  buses: readonly BusOnMap[],
  isLoading: boolean,
  failed: boolean,
): BusStatus {
  if (failed && buses.length === 0) {
    return { text: "Can’t reach the bus service", failed: true }
  }
  return {
    text: isLoading ? "Looking for buses…" : countBuses(buses),
    failed: false,
  }
}
