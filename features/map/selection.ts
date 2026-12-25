import type { Stop } from "@/data/gtfs/types"
import type { Arrival } from "@/data/thebus"

/** The route on the map, instead of the stops near the anchor. */
export type RouteMode = {
  readonly routeId: string
  readonly directionIndex: number
}

/** A route to show, in its first direction unless another is known. */
export type RouteChoice = {
  readonly routeId: string
  readonly directionIndex?: number
}

/** Everything the rider has picked on the map. */
export type Selection = {
  readonly mode: RouteMode | null
  /** The stop whose card is open. */
  readonly stop: Stop | null
  /** An arrival picked on that card. */
  readonly arrival: Arrival | null
  /** The trip of an arrival to pick as soon as the card lists it. */
  readonly awaitedTripId: string | null
  /** The number of the bus whose popup is open. */
  readonly busNumber: string | null
}

export const NOTHING_SELECTED: Selection = {
  mode: null,
  stop: null,
  arrival: null,
  awaitedTripId: null,
  busNumber: null,
}

export type SelectionChange = (current: Selection) => Selection

export const withStop =
  (stop: Stop): SelectionChange =>
  current =>
    current.stop?.stop_id === stop.stop_id
      ? current
      : { ...current, stop, arrival: null, awaitedTripId: null }

export const withoutStop: SelectionChange = current => ({
  ...NOTHING_SELECTED,
  mode: current.mode,
  busNumber: current.busNumber,
})

export const withoutStopOrBus: SelectionChange = current => ({
  ...NOTHING_SELECTED,
  mode: current.mode,
})

export const withArrival =
  (arrival: Arrival): SelectionChange =>
  current => ({ ...current, arrival, awaitedTripId: null })

export const withBus =
  (busNumber: string): SelectionChange =>
  current => ({ ...current, busNumber })

/** Opens the popup of a bus, or closes it if it was open. */
export const withBusToggled =
  (busNumber: string): SelectionChange =>
  current => ({
    ...current,
    busNumber: current.busNumber === busNumber ? null : busNumber,
  })

/** Opens the card of the stop that a bus's popup says is next. */
export const withNextStop =
  (stop: Stop): SelectionChange =>
  current => ({ ...withStop(stop)(current), busNumber: null })

/** Shows a route. Picking the one that is already there keeps its direction. */
export const withRoute =
  (choice: RouteChoice): SelectionChange =>
  current => ({ ...NOTHING_SELECTED, mode: enter(choice, current.mode) })

/** Shows the route of an arrival, unless the rider has moved on by now. */
export const withRouteOf =
  (arrival: Arrival, choice: RouteChoice): SelectionChange =>
  current =>
    current.arrival?.id === arrival.id
      ? { ...current, mode: enter(choice, current.mode) }
      : current

export const flipped: SelectionChange = current =>
  current.mode === null
    ? current
    : {
        ...NOTHING_SELECTED,
        mode: {
          routeId: current.mode.routeId,
          directionIndex: current.mode.directionIndex === 0 ? 1 : 0,
        },
      }

/** Replaces everything with a stop and, if it is known, a route through it. */
export const withOnly =
  (
    stop: Stop | null,
    choice: RouteChoice | null = null,
    awaitedTripId: string | null = null,
  ): SelectionChange =>
  current => ({
    ...NOTHING_SELECTED,
    mode: choice === null ? null : enter(choice, current.mode),
    stop,
    awaitedTripId,
  })

/** Returns the same object if nothing changes, so that nothing is redrawn. */
function enter(choice: RouteChoice, mode: RouteMode | null): RouteMode {
  const { routeId, directionIndex } = choice
  const isSame =
    mode?.routeId === routeId &&
    (directionIndex === undefined || directionIndex === mode.directionIndex)
  return isSame ? mode : { routeId, directionIndex: directionIndex ?? 0 }
}
