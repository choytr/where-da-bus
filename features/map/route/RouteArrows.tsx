import { memo, useMemo } from "react"
import { StyleSheet, View } from "react-native"
import { Marker } from "react-native-maps"
import type { Coords } from "@/lib/distance"
import { CENTER } from "../markers/geometry"
import { LAYER } from "../markers/layers"
import { placeArrows } from "./arrows"

/** Enough for one every 500 meters on a route of 20 kilometers. */
const COUNT = 40

/** Arrows on the route's line. The same markers are used for every route. */
export const RouteArrows = memo(function RouteArrows({
  line,
  heading,
}: {
  line: readonly Coords[]
  /** How far the map is turned. The markers don't turn with it. */
  heading: number
}) {
  const arrows = useMemo(() => placeArrows(line, COUNT), [line])
  return arrows.map(({ at, bearing, visible }, index) => (
    <Marker
      key={index}
      identifier={`arrow-${index}`}
      coordinate={{ latitude: at.lat, longitude: at.lon }}
      anchor={CENTER}
      zIndex={LAYER.arrow}
      accessibilityElementsHidden
    >
      <View
        style={[styles.box, { opacity: visible ? 1 : 0 }]}
        pointerEvents="none"
      >
        {/* The marker's own `rotation` does nothing on Apple Maps. */}
        <View
          testID={`arrow-${index}`}
          style={[
            styles.arrow,
            { transform: [{ rotate: `${bearing - heading}deg` }] },
          ]}
        />
      </View>
    </Marker>
  ))
})

const styles = StyleSheet.create({
  // Small, so that it doesn't take taps from the stops beside it.
  box: {
    width: 20,
    height: 20,
    alignItems: "center",
    justifyContent: "center",
  },
  // Transparent borders on both sides turn the bottom one into a triangle.
  arrow: {
    width: 0,
    height: 0,
    borderLeftWidth: 5.5,
    borderRightWidth: 5.5,
    borderBottomWidth: 12,
    borderLeftColor: "transparent",
    borderRightColor: "transparent",
    borderBottomColor: "#ffffff",
  },
})
