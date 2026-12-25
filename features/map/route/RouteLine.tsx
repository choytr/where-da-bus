import { memo } from "react"
import { Polyline } from "react-native-maps"
import type { Coords } from "@/lib/distance"
import { useTheme } from "@/lib/theme"

/** The road a route runs on. Always on the map, without any points if unused. */
export const RouteLine = memo(function RouteLine({
  line,
}: {
  line: readonly Coords[]
}) {
  const { palette } = useTheme()
  return (
    <Polyline
      testID="route-line"
      coordinates={line.map(({ lat, lon }) => ({
        latitude: lat,
        longitude: lon,
      }))}
      strokeWidth={4}
      strokeColor={palette.route}
    />
  )
})
