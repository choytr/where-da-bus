import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import type { Stop } from "@/data/gtfs/types"
import type { Arrival } from "@/data/thebus"
import { schedule } from "@/lib/schedule"
import { CAMERA_MS } from "./useMapCamera"
import {
  NOTHING_SELECTED,
  flipped,
  withArrival,
  withBus,
  withBusToggled,
  withNextStop,
  withOnly,
  withRoute,
  withRouteOf,
  withStop,
  withoutStop,
  withoutStopOrBus,
  type RouteChoice,
  type SelectionChange,
} from "./selection"

/**
 * What is selected on the map, and every way to change it.
 *
 * A change of route replaces all the markers. The map has crashed when that
 * happened again before the first was done, so those are kept apart.
 */
export function useMapSelection() {
  const [selection, setSelection] = useState(NOTHING_SELECTED)
  const latest = useRef(selection)
  const busyUntil = useRef(0)
  const cancelWaiting = useRef(() => {})
  useEffect(() => () => cancelWaiting.current(), [])

  const apply = useCallback((change: SelectionChange) => {
    const next = change(latest.current)
    if (next.mode !== latest.current.mode) {
      busyUntil.current = Date.now() + CAMERA_MS
    }
    latest.current = next
    setSelection(next)
  }, [])

  /** For every change that might change the route. The last one wins. */
  const applyInTurn = useCallback(
    (change: SelectionChange) => {
      cancelWaiting.current()
      const wait = busyUntil.current - Date.now()
      const changesRoute = change(latest.current).mode !== latest.current.mode
      if (changesRoute && wait > 0) {
        cancelWaiting.current = schedule(() => apply(change), wait)
      } else {
        apply(change)
      }
    },
    [apply],
  )

  const actions = useMemo(
    () => ({
      selectStop: (stop: Stop) => apply(withStop(stop)),
      selectNextStop: (stop: Stop) => apply(withNextStop(stop)),
      closeStop: () => apply(withoutStop),
      closeStopAndBus: () => apply(withoutStopOrBus),
      selectArrival: (arrival: Arrival) => apply(withArrival(arrival)),
      openBus: (busNumber: string) => apply(withBus(busNumber)),
      toggleBus: (busNumber: string) => apply(withBusToggled(busNumber)),
      showRoute: (choice: RouteChoice) => applyInTurn(withRoute(choice)),
      showRouteOf: (arrival: Arrival, choice: RouteChoice) =>
        applyInTurn(withRouteOf(arrival, choice)),
      showOnly: (
        stop: Stop | null,
        choice?: RouteChoice | null,
        awaitedTripId?: string | null,
      ) => applyInTurn(withOnly(stop, choice, awaitedTripId)),
      leaveRoute: () => applyInTurn(withOnly(null)),
      /** Ignored while busy, so that tapping it fast doesn't end up anywhere. */
      flipRoute: () => {
        if (Date.now() >= busyUntil.current) apply(flipped)
      },
    }),
    [apply, applyInTurn],
  )
  return { selection, ...actions }
}
