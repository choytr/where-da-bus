import { memo } from "react"
import { StyleSheet, Text, View } from "react-native"
import { Marker, type MarkerPressEvent } from "react-native-maps"
import type { Stop } from "@/data/gtfs/types"
import { useTheme } from "@/lib/theme"
import {
  MARKER,
  STOP_LABEL,
  labelPosition,
  type LabelPlacement,
} from "./geometry"
import type { MapScale } from "./labels"
import { LAYER } from "./layers"

const ICON_SIZE = { normal: 24, selected: 32 }
const DOT_SIZE = { normal: 8, selected: 14 }

export type StopMarkerProps = {
  stop: Stop
  selected: boolean
  /** Null hides the name. */
  label: LabelPlacement | null
  scale: MapScale
  onPress: (stop: Stop, event: MarkerPressEvent) => void
}

/**
 * A stop: an icon with its name, or only a dot when zoomed out.
 *
 * Read docs/map.md before changing what is inside a marker.
 */
export const StopMarker = memo(function StopMarker({
  stop,
  selected,
  label,
  scale,
  onPress,
}: StopMarkerProps) {
  const { palette } = useTheme()
  const isIcon = scale === "street"
  const size = (isIcon ? ICON_SIZE : DOT_SIZE)[selected ? "selected" : "normal"]

  return (
    <Marker
      identifier={stop.stop_id}
      coordinate={{ latitude: stop.lat, longitude: stop.lon }}
      anchor={CENTER}
      zIndex={LAYER.stop}
      accessibilityLabel={stop.stop_name}
      onPress={event => onPress(stop, event)}
    >
      <View style={styles.box} pointerEvents="none">
        <View
          style={[
            styles.icon,
            {
              width: size,
              height: size,
              borderRadius: isIcon ? size / 4 : size / 2,
              backgroundColor: palette.pin,
              borderColor: palette.background,
              borderWidth: isIcon ? 1.5 : 1,
            },
          ]}
        >
          <BusGlyph
            scale={isIcon ? size / ICON_SIZE.normal : 0}
            color={palette.pinGlyph}
            windowColor={palette.pin}
          />
        </View>
        <Text
          numberOfLines={2}
          style={[
            styles.label,
            labelPosition(MARKER, STOP_LABEL, label),
            selected && styles.selectedLabel,
            {
              opacity: label === null ? 0 : 1,
              color: palette.text,
              textShadowColor: palette.background,
            },
          ]}
        >
          {stop.stop_name}
        </Text>
      </View>
    </Marker>
  )
})

const CENTER = { x: 0.5, y: 0.5 }

function BusGlyph({
  scale,
  color,
  windowColor,
}: {
  scale: number
  color: string
  windowColor: string
}) {
  return (
    <View
      style={[
        styles.bus,
        { opacity: scale === 0 ? 0 : 1, transform: [{ scale }] },
      ]}
    >
      <View style={[styles.busBody, { backgroundColor: color }]}>
        <View style={[styles.busWindow, { backgroundColor: windowColor }]} />
      </View>
      <View style={styles.busWheels}>
        <View style={[styles.busWheel, { backgroundColor: color }]} />
        <View style={[styles.busWheel, { backgroundColor: color }]} />
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  box: { ...MARKER, alignItems: "center", justifyContent: "center" },
  icon: { alignItems: "center", justifyContent: "center" },
  label: {
    height: STOP_LABEL.height,
    fontSize: 11,
    lineHeight: 14,
    fontWeight: "600",
    textAlign: "center",
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 4,
  },
  selectedLabel: { fontWeight: "800" },
  bus: {
    width: 14,
    height: 11,
    alignItems: "center",
    justifyContent: "space-between",
  },
  busBody: {
    width: 14,
    height: 8,
    borderRadius: 2.5,
    alignItems: "center",
    paddingTop: 1.5,
  },
  busWindow: { width: 9, height: 3, borderRadius: 1 },
  busWheels: {
    width: 11,
    flexDirection: "row",
    justifyContent: "space-between",
  },
  busWheel: { width: 3, height: 3, borderRadius: 1.5 },
})
