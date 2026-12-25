import { useRef, useState } from "react"
import { metersBetween, type Coords } from "@/lib/distance"
import {
  screensBetween,
  visibleCenter,
  widthInMeters,
  type Region,
} from "./region"

/** This far from the anchor, as a fraction of the screen's width. */
const FAR = 0.25
/** Or this many screens in total, for moving around without getting far. */
const LONG_WANDER = 1.5

/**
 * Whether to offer "Search this area", because the map has moved away from the
 * anchor. Once made, the offer stands until the anchor moves.
 */
export function useSearchAreaOffer(anchor: Coords) {
  const [offeredFor, setOfferedFor] = useState<Coords | null>(null)
  const journey = useRef<{
    from: Coords
    last: Region | null
    screens: number
  }>({ from: anchor, last: null, screens: 0 })

  return {
    isOffered: offeredFor === anchor,

    onSettled: (camera: Region, visible: number) => {
      const { last, screens } =
        journey.current.from === anchor
          ? journey.current
          : { last: null, screens: 0 }
      const wandered =
        last === null ? 0 : screens + screensBetween(last, camera)
      journey.current = { from: anchor, last: camera, screens: wandered }

      const away = metersBetween(anchor, visibleCenter(camera, visible))
      if (away > FAR * widthInMeters(camera) || wandered > LONG_WANDER) {
        setOfferedFor(anchor)
      }
    },
  }
}
