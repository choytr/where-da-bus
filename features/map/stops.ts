import type { Stop } from "@/data/gtfs/types"
import { metersBetween, type Coords } from "@/lib/distance"

export const coordsOf = ({ lat, lon }: Stop): Coords => ({ lat, lon })

/** Null if the anchor is the stop itself, because "0 m" says nothing. */
export function distanceTo(stop: Stop, anchor: Coords): number | null {
  const meters = metersBetween(anchor, stop)
  return meters < 1 ? null : meters
}

/** A loop has the same stop twice, but it needs only one marker. */
export function uniqueStops<S extends Stop>(stops: readonly S[]): readonly S[] {
  return [...new Map(stops.map(stop => [stop.stop_id, stop])).values()]
}
