import { StyleSheet, Text, View } from "react-native"
import { Marker, type MarkerPressEvent } from "react-native-maps"
import type { Coords } from "@/lib/distance"
import { useTheme } from "@/lib/theme"
import { MARKER } from "./geometry"
import { LAYER } from "./layers"

const LABEL = "Search here"
const GAP = 4
const PILL_HEIGHT = 30
const HEIGHT = MARKER.height + GAP + PILL_HEIGHT
/** The middle of the pin, not of the pin and the pill together. */
const ANCHOR = { x: 0.5, y: MARKER.height / 2 / HEIGHT }

/** Where the rider held a finger, offering to search there. */
export function PendingMarker({
  at,
  onPress,
}: {
  at: Coords
  onPress: (event: MarkerPressEvent) => void
}) {
  const { palette } = useTheme()
  return (
    <Marker
      identifier="pending-anchor"
      coordinate={{ latitude: at.lat, longitude: at.lon }}
      anchor={ANCHOR}
      zIndex={LAYER.pending}
      accessibilityRole="button"
      accessibilityLabel={LABEL}
      onPress={onPress}
    >
      <View style={styles.box} pointerEvents="none">
        <View style={styles.pinBox}>
          <View
            style={[
              styles.pin,
              {
                backgroundColor: palette.text,
                borderColor: palette.background,
              },
            ]}
          >
            <View
              style={[styles.core, { backgroundColor: palette.background }]}
            />
          </View>
        </View>
        <View
          style={[
            styles.pill,
            {
              backgroundColor: palette.background,
              borderColor: palette.border,
            },
          ]}
        >
          <Text style={[styles.text, { color: palette.text }]}>{LABEL}</Text>
        </View>
      </View>
    </Marker>
  )
}

const styles = StyleSheet.create({
  box: { width: 132, height: HEIGHT, alignItems: "center", gap: GAP },
  pinBox: { height: MARKER.height, justifyContent: "center" },
  pin: {
    width: 26,
    height: 26,
    borderRadius: 13,
    borderWidth: 2,
    alignItems: "center",
    justifyContent: "center",
  },
  core: { width: 8, height: 8, borderRadius: 4 },
  pill: {
    height: PILL_HEIGHT,
    paddingHorizontal: 12,
    borderRadius: PILL_HEIGHT / 2,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: "center",
    justifyContent: "center",
  },
  text: { fontSize: 13, fontWeight: "600" },
})
