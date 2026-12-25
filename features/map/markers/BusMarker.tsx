import { memo } from "react"
import { StyleSheet, Text, View } from "react-native"
import { Marker, type MarkerPressEvent } from "react-native-maps"
import type { Stop } from "@/data/gtfs/types"
import { useTheme, type Palette } from "@/lib/theme"
import type { BusOnMap } from "../route/buses"
import { adherenceOf, type Adherence } from "./adherence"
import { busDetail } from "./busDetail"
import {
  BUS_LABEL,
  LABEL_OFFSET,
  MARKER,
  POPUP,
  POPUP_LINE,
  POPUP_PADDING,
  labelPosition,
  type LabelPlacement,
  type Size,
} from "./geometry"
import { LAYER } from "./layers"

const DOT_SIZE = { normal: 22, highlighted: 28 }

/** Large enough for the popup on either side, or it couldn't be tapped. */
const OPEN_BOX: Size = {
  width: POPUP.width,
  height: 2 * (LABEL_OFFSET + POPUP.height),
}

export type BusMarkerProps = {
  bus: BusOnMap
  /** It serves the selected arrival. */
  highlighted: boolean
  /** Its popup is open. */
  selected: boolean
  /** Null hides the number. */
  label: LabelPlacement | null
  nextStop: Stop | null
  onPress: (bus: BusOnMap, event: MarkerPressEvent) => void
  onPressNextStop: (stop: Stop, event: MarkerPressEvent) => void
}

/**
 * A bus: a dot with its number, or with a popup that says how it's doing.
 *
 * Read docs/map.md before changing what is inside a marker.
 */
export const BusMarker = memo(function BusMarker({
  bus,
  highlighted,
  selected,
  label,
  nextStop,
  onPress,
  onPressNextStop,
}: BusMarkerProps) {
  const { palette } = useTheme()
  const { number, position, adherence } = bus.vehicle
  const size = highlighted ? DOT_SIZE.highlighted : DOT_SIZE.normal
  const box = selected ? OPEN_BOX : MARKER
  const detail = busDetail(bus)

  // MapKit only reports a tap on the whole marker, not on part of the popup.
  const press = (event: MarkerPressEvent) => {
    if (selected && nextStop !== null) onPressNextStop(nextStop, event)
    else onPress(bus, event)
  }

  return (
    <Marker
      identifier={`bus-${number}`}
      coordinate={{ latitude: position.lat, longitude: position.lon }}
      anchor={CENTER}
      zIndex={LAYER.bus}
      onPress={press}
      accessibilityLabel={selected ? detail.join(", ") : number}
    >
      <View style={[styles.box, box]} pointerEvents="none">
        <View
          testID={`bus-dot-${number}`}
          style={{
            width: size,
            height: size,
            borderRadius: size / 2,
            backgroundColor: palette.live,
            ...ringFor(adherenceOf(adherence), palette),
          }}
        />
        <Text
          testID={`bus-label-${number}`}
          numberOfLines={1}
          style={[
            styles.label,
            labelPosition(box, BUS_LABEL, label),
            highlighted && styles.highlightedLabel,
            {
              opacity: label === null || selected ? 0 : 1,
              color: palette.text,
              textShadowColor: palette.background,
            },
          ]}
        >
          {number}
        </Text>
        <View
          testID={`bus-popup-${number}`}
          style={[
            styles.popup,
            labelPosition(box, POPUP, label),
            {
              opacity: selected ? 1 : 0,
              backgroundColor: palette.background,
              borderColor: palette.border,
            },
          ]}
        >
          {detail.map((line, index) => (
            <Text
              key={index}
              numberOfLines={1}
              style={[
                styles.line,
                index === 0 && styles.numberLine,
                { color: palette.text },
              ]}
            >
              {line}
            </Text>
          ))}
          <Text
            numberOfLines={1}
            style={[
              styles.line,
              { color: palette.pin, opacity: nextStop === null ? 0 : 1 },
            ]}
          >
            {nextStop === null ? " " : `Next: ${nextStop.stop_name}`}
          </Text>
        </View>
      </View>
    </Marker>
  )
})

const CENTER = { x: 0.5, y: 0.5 }

function ringFor(adherence: Adherence, palette: Palette) {
  switch (adherence) {
    case "late":
      return { borderColor: palette.late, borderWidth: 3 }
    case "early":
      return { borderColor: palette.early, borderWidth: 3 }
    default:
      return { borderColor: palette.background, borderWidth: 2 }
  }
}

const styles = StyleSheet.create({
  box: { alignItems: "center", justifyContent: "center" },
  label: {
    height: BUS_LABEL.height,
    fontSize: 11,
    lineHeight: 14,
    fontWeight: "600",
    textAlign: "center",
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 4,
  },
  highlightedLabel: { fontWeight: "800" },
  popup: {
    paddingVertical: POPUP_PADDING,
    paddingHorizontal: 8,
    borderRadius: 8,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: "center",
  },
  line: {
    height: POPUP_LINE,
    fontSize: 11,
    lineHeight: POPUP_LINE,
    textAlign: "center",
  },
  numberLine: { fontWeight: "800" },
})
