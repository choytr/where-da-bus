import { useEffect, useEffectEvent } from "react"
import { router } from "expo-router"

export type MapRequest =
  | { readonly kind: "stop"; readonly stopId: string }
  | { readonly kind: "route"; readonly routeId: string }
  | {
      readonly kind: "arrival"
      /** The number on the bus. The live data has no route ids. */
      readonly routeName: string
      readonly headsign: string
      readonly stopId: string | null
      /** The trip to pick on the stop's card, or null to only show the route. */
      readonly tripId: string | null
    }

let answer: ((request: MapRequest) => void) | null = null
/** Asked for before there was a map to answer. */
let waiting: MapRequest | null = null

/** Opens the Map tab and shows something on it. */
export function showOnMap(request: MapRequest): void {
  if (answer === null) waiting = request
  else answer(request)

  if (router.canDismiss()) router.dismissAll()
  router.navigate("/")
}

/** Calls `onRequest` once for each request. Only the map screen uses this. */
export function useMapRequests(onRequest: (request: MapRequest) => void) {
  const handle = useEffectEvent(onRequest)
  useEffect(() => {
    answer = request => handle(request)
    if (waiting !== null) handle(waiting)
    waiting = null
    return () => {
      answer = null
    }
  }, [])
}
