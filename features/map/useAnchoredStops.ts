import { useCallback, useState } from "react"
import { useGtfsQueries } from "@/data/gtfs/queries"
import type { StopWithDistance } from "@/data/gtfs/types"
import type { Coords } from "@/lib/distance"
import { useLocation } from "@/lib/useLocation"
import { useQuery } from "@/lib/useQuery"

/** Downtown Honolulu, until there is somewhere better. */
export const FALLBACK_ANCHOR: Coords = { lat: 21.3069, lon: -157.8583 }

const NO_STOPS: readonly StopWithDistance[] = []

/** The anchor, and the stops around it. */
export function useAnchoredStops() {
  const { nearby } = useGtfsQueries()
  const { coords, status: locationStatus, request } = useLocation()
  const [chosen, setChosen] = useState<Coords | null>(null)

  const anchor = chosen ?? coords ?? FALLBACK_ANCHOR
  const { status, latest = NO_STOPS } = useQuery(
    `${anchor.lat},${anchor.lon}`,
    () => nearby(anchor),
  )

  /** Finds the rider, and only then lets go of a chosen anchor. */
  const recenter = useCallback(async () => {
    const found = await request()
    if (found !== null) setChosen(null)
  }, [request])

  return {
    anchor,
    /** The rider's position while that is the anchor, otherwise null. */
    riderAnchor: chosen === null ? coords : null,
    isRiderKnown: coords !== null,
    /** Nearest first. Keeps the old ones until the new ones are there. */
    stops: latest,
    status,
    locationStatus,
    setAnchor: setChosen,
    /** Finds the rider, but keeps a chosen anchor. */
    locate: request,
    recenter,
  }
}
