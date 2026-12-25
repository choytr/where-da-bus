import { useCallback, useEffect, useRef, useState } from "react"
import { schedule } from "@/lib/schedule"

/** Slightly longer than iOS waits for the second tap of a double tap. */
const HOLD_MS = 320

/**
 * Stops the map from taking quick taps on two markers for a double tap, which
 * zooms. Turning zoom off for a moment is the only way: MapKit's own gesture
 * isn't exposed.
 */
export function useZoomGuard() {
  const [zoomEnabled, setZoomEnabled] = useState(true)
  const cancel = useRef(() => {})
  useEffect(() => () => cancel.current(), [])

  const holdZoom = useCallback(() => {
    cancel.current()
    setZoomEnabled(false)
    cancel.current = schedule(() => setZoomEnabled(true), HOLD_MS)
  }, [])
  return { zoomEnabled, holdZoom }
}
