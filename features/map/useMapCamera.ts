import { useRef, useState } from "react"
import type MapView from "react-native-maps"
import { NEARBY_RADIUS_METERS } from "@/data/gtfs/queries"
import type { Coords } from "@/lib/distance"
import { centeredOn, regionAround, type Region } from "./region"
import type { MapLayout } from "./useMapLayout"

export const CAMERA_MS = 350

/** Where the map is, and ways to move it. */
export function useMapCamera({ detent, visibleAt }: MapLayout, start: Coords) {
  const mapRef = useRef<MapView>(null)
  const [initialRegion] = useState(() =>
    regionAround(start, NEARBY_RADIUS_METERS),
  )
  const [region, setRegion] = useState(initialRegion)
  const [heading, setHeading] = useState(0)

  return {
    mapRef,
    initialRegion,
    /** Where the map last came to rest. */
    region,
    /** How far the map is turned, in degrees clockwise from north. */
    heading,

    onSettled: (settled: Region) => {
      setRegion(settled)
      void mapRef.current
        ?.getCamera()
        .then(camera => setHeading(camera.heading ?? 0))
        .catch(() => {})
    },

    /** Moves and zooms, to fit a circle above the sheet. */
    frame: (
      center: Coords,
      { radius = NEARBY_RADIUS_METERS, sheetAt = detent } = {},
    ) => {
      const target = regionAround(center, radius, visibleAt(sheetAt))
      mapRef.current?.animateToRegion(target, CAMERA_MS)
    },

    /** Moves without zooming. */
    panTo: (center: Coords, { sheetAt = detent } = {}) => {
      const target = centeredOn(region, center, visibleAt(sheetAt))
      mapRef.current?.animateToRegion(target, CAMERA_MS)
    },
  }
}
