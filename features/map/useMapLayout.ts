import { useMemo, useState } from "react"
import { useWindowDimensions, type LayoutChangeEvent } from "react-native"
import { useSafeAreaInsets } from "react-native-safe-area-context"
import { PEEK, detentsFor } from "./sheet/detents"

export type MapLayout = ReturnType<typeof useMapLayout>

/** The sizes of the map and of the sheet over it, in points. */
export function useMapLayout(tabBarHeight: number) {
  const insets = useSafeAreaInsets()
  const window = useWindowDimensions()
  const [measuredHeight, setMeasuredHeight] = useState<number | null>(null)
  const [detent, setDetent] = useState<number>(PEEK)

  const height = measuredHeight ?? window.height
  // The tab bar covers the bottom of the map, unless the navigator already
  // made the screen shorter. Which one it does has changed between versions.
  const tabBarOverlap = Math.max(
    0,
    Math.min(tabBarHeight, height - (window.height - tabBarHeight)),
  )
  const detents = useMemo(
    () => detentsFor(height, tabBarOverlap, insets.top),
    [height, tabBarOverlap, insets.top],
  )

  return {
    width: window.width,
    height,
    topInset: insets.top,
    tabBarOverlap,
    /** The heights the sheet can have. */
    detents,
    /** Which of them it has, as an index. */
    detent,
    setDetent,
    /** The fraction of the map's height that is above the sheet. */
    visibleAt: (index: number) =>
      1 - (detents[index] ?? detents[PEEK]) / height,
    onLayout: (event: LayoutChangeEvent) =>
      setMeasuredHeight(event.nativeEvent.layout.height),
  }
}
