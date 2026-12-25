import { memo, useCallback, useEffect, useState } from "react"
import { StyleSheet, Text, View } from "react-native"
import { Marker, type MarkerPressEvent } from "react-native-maps"
import { schedule } from "@/lib/schedule"
import { useTheme } from "@/lib/theme"
import { adherenceOf } from "./adherence"
import { busDetailLines, busLabel } from "./busDetail"
import { Z } from "./layers"
import type { LabelPlacement } from "./labels"
import type { BusOnMap } from "./useVehicles"
import type { Stop } from "@/data/gtfs/types"

/**
 * One bus on the route: a dot, a fleet number, and — when it is the one a rider
 * tapped — a popup saying how it is running.
 *
 * **Every rule `StopMarker` follows applies here and is not optional**, and this
 * layer is the one that tests them: stops change only when a rider pans, while
 * buses are added and removed every sixty seconds. That is far more churn
 * across the seam behind the SIGABRT in `docs/backlog.md` than anything shipped
 * so far.
 *
 * - **The label and the popup are always mounted** — *and so is every line
 *   inside the popup* — and hidden with `opacity`. Rendering the label
 *   conditionally once made markers jump bodily to the screen's top-left
 *   corner, and Increment 9 reintroduced exactly that bug in miniature by
 *   mounting the covered-stop line only when there was a covered stop: Truman,
 *   2026-08-10, *"sometimes tapping the bus icons makes it jump around to
 *   random locations."* A child appearing inside a marker resizes the
 *   annotation view, and the annotation is what MapKit places. Nothing in this
 *   subtree may come and go.
 * - **Both are `position: 'absolute'`**, outside the marker's layout box,
 *   because `AIRMapMarker.reactSetFrame:` sizes the annotation view from the
 *   React layout and MapKit hit-tests by frame. A popup counted in the layout
 *   would put the dot off its own coordinate *and* eat taps meant for the pins
 *   beside it.
 * - **`zIndex` is a layer constant, and never changes.** It was removed once on
 *   the theory that it caused the SIGABRT; `docs/backlog.md` records that theory
 *   as *disproved*. Without one, MapKit's own documentation says the order of
 *   annotations sharing a z-index is arbitrary — which a rider sees as layers
 *   swapping over each other while they pan. The reproduction that was recorded
 *   involved the value *changing* across many annotations, so it does not; see
 *   `StopMarker`.
 * - **`tracksViewChanges` pulses false** after the bitmap is captured, or every
 *   marker re-renders every frame for as long as it is on screen.
 *
 * A bus is `memo`ised on the text it actually draws, so the thirty-second age
 * tick costs nothing at all for an unselected bus — the collapsed label is the
 * fleet number and the fleet number does not tick.
 */

/** Round, where a stop's tile is square: shape says which layer at a glance. */
const SLOT = 34
const DOT = 22
const GAP = 3
const LABEL_HEIGHT = 14
const WIDTH = 150

/**
 * The popup's box. **`labels.ts` holds the same numbers** as
 * `SELECTED_BUS_GEOMETRY`, because the collision map has to reserve the space
 * this actually occupies; a popup that draws taller than it claims lands on top
 * of the names it was placed around.
 */
export const DETAIL_LINE_HEIGHT = 15
export const DETAIL_PADDING = 5
/**
 * Four lines, not three: the tallest the popup gets is the three it always has
 * plus the covered stop. Reserving the tall version always is deliberate — the
 * labeller cannot know whether a stop is underneath, and a box that claims more
 * than it draws only makes the names around it more generous.
 */
export const DETAIL_HEIGHT = DETAIL_LINE_HEIGHT * 4 + DETAIL_PADDING * 2
const DETAIL_WIDTH = 132

/** The view is the dot and nothing else, so the coordinate sits at its center. */
const ANCHOR = { x: 0.5, y: 0.5 }

/** Long enough to capture a changed bitmap, short enough not to keep redrawing. */
const TRACK_MS = 450

export type BusMarkerProps = {
  bus: BusOnMap
  /** Drawn larger, for the bus behind the arrival a rider just tapped. */
  highlighted: boolean
  /**
   * Tapped, and showing its popup. At most one bus on the map is.
   *
   * Distinct from `highlighted`, which follows a tapped *arrival*: one is a
   * rider asking about a bus and the other is the map answering a question
   * about a departure. Both can be true of the same bus.
   */
  selected: boolean
  /**
   * Which side of the dot the fleet number sits on, or null for a bare dot.
   *
   * **This used to be unconditional**, and on a device that was twelve labels
   * overprinting each other and the stop pins at route scale — 2026-08-09,
   * screenshot 2. Buses now go through the same collision map as stop names,
   * and are suppressed entirely at route scale, where the dot alone is the
   * answer. Null means *invisible*, never absent; see the render.
   */
  placement: LabelPlacement | null
  /**
   * Where this bus is heading next, named in the popup.
   *
   * **It used to be the stop the dot was *covering***, which was a fact about
   * the map rather than about the bus — *"I now think it'd be more intuitive
   * for it to show that bus' next stop"* (2026-08-21). Derived by projecting
   * both onto the route's line; see `nextStop.ts`.
   *
   * **Only ever non-null for the selected bus**, a cost decision: it is a walk
   * over the whole shape, and doing it for every bus on every poll would be the
   * kind of work this component is shaped to avoid.
   *
   * Absent, its line is still drawn — empty and transparent. See the header.
   */
  nextStop: Stop | null
  /**
   * A tap on the dot. The bus takes it — selecting itself — rather than handing
   * it away, which is what it did before Increment 9.
   *
   * **Must be stable across renders.** It is compared by identity below, so a
   * fresh arrow per render would re-render every bus on the map — the exact
   * cost `MapScreen`'s `selectRef` was written to avoid.
   */
  onPress: (bus: BusOnMap, event: MarkerPressEvent) => void
  /**
   * Open the next stop, when the popup is showing one.
   *
   * A second press on an open popup takes the stop it names — so "where is this
   * bus going next" and "when does it get there" are one tap apart. Stable
   * across renders, for the same reason as `onPress`.
   */
  onPressNextStop: (stop: Stop) => void
}

/** What this marker actually draws, which is all `memo` needs to compare. */
function textOf({
  bus,
  selected,
}: Pick<BusMarkerProps, "bus" | "selected">): string {
  return selected ? busDetailLines(bus).join("\0") : busLabel(bus)
}

export const BusMarker = memo(
  function BusMarker({
    bus,
    highlighted,
    selected,
    placement,
    nextStop,
    onPress,
    onPressNextStop,
  }: BusMarkerProps) {
    const { palette } = useTheme()
    const [tracking, setTracking] = useState(true)

    /**
     * The second tap, and the reason the first one can belong to the bus.
     *
     * A press on an open popup offering a stop takes that stop. Decided here
     * rather than in `MapScreen` so the answer to "what does that line do" sits
     * next to the line that draws it.
     */
    const handlePress = useCallback(
      (event: MarkerPressEvent) => {
        if (selected && nextStop !== null) {
          event.stopPropagation()
          onPressNextStop(nextStop)
          return
        }
        onPress(bus, event)
      },
      [onPress, onPressNextStop, bus, selected, nextStop],
    )

    const label = busLabel(bus)
    const detail = busDetailLines(bus)
    const drawn = textOf({ bus, selected })
    const adherence = adherenceOf(bus.vehicle.adherence)

    // Mount included: the first bitmap has to be captured too.
    useEffect(() => {
      setTracking(true)
      return schedule(() => setTracking(false), TRACK_MS)
    }, [drawn, highlighted, placement, adherence, nextStop])

    const size = highlighted ? DOT + 6 : DOT

    /**
     * The wrapper's own box, which the label and the popup are positioned
     * against — so both are measured from the *dot* (the wrapper's centre)
     * rather than from an edge that moves when the wrapper grows.
     */
    const wrapWidth = selected ? DETAIL_WIDTH : SLOT
    const wrapHeight = selected ? SLOT + 2 * (DETAIL_HEIGHT + GAP) : SLOT

    /**
     * The ring. On time and unreported both keep the plain contrast border —
     * absence means fine, which is what stops route scale reading as a wall of
     * traffic lights when most of a fleet is a couple of minutes behind.
     */
    const ring =
      adherence === "late"
        ? palette.late
        : adherence === "early"
          ? palette.early
          : palette.background

    return (
      <Marker
        identifier={`bus-${bus.vehicle.number}`}
        coordinate={{
          latitude: bus.vehicle.position.lat,
          longitude: bus.vehicle.position.lon,
        }}
        anchor={ANCHOR}
        // The live layer, above every stop. A **constant** — never
        // per-selection, which is the version that once crashed reliably. See
        // `layers.ts` and `StopMarker`'s note.
        zIndex={Z.bus}
        tracksViewChanges={tracking}
        onPress={handlePress}
        // No `title`: a `Marker` with one gets a native callout that MapKit
        // selects by itself, which is a second selection this app cannot see.
        accessibilityLabel={selected ? detail.join(", ") : label}
      >
        {/*
          **The frame grows while the popup is open, and that is what makes the
          popup tappable.** MapKit hit-tests an annotation by its frame and
          gives the whole annotation one `onPress` — there is no such thing as
          tapping a particular child. A popup drawn outside the frame therefore
          swallowed taps into the map: Truman, 2026-08-10, *"tapping the
          overlapping stop's label in the live bus popup doesn't do anything."*

          The dot stays on its own coordinate throughout, because it stays
          centered in the wrapper and the anchor is the wrapper's center.
        */}
        <View
          style={[styles.wrap, selected && styles.wrapSelected]}
          pointerEvents="none"
        >
          <View
            style={[
              styles.dot,
              {
                width: size,
                height: size,
                borderRadius: size / 2,
                backgroundColor: palette.live,
                borderColor: ring,
                // Wider when it is saying something, so the hue has enough
                // pixels to be a colour rather than an edge.
                borderWidth:
                  adherence === "late" || adherence === "early" ? 3 : 2,
              },
            ]}
          />

          {/* Always mounted; see this file's header. */}
          <Text
            testID={`bus-label-${bus.vehicle.number}`}
            numberOfLines={1}
            style={[
              styles.label,
              { left: (wrapWidth - WIDTH) / 2 },
              placement === "above"
                ? { bottom: wrapHeight / 2 + SLOT / 2 + GAP }
                : { top: wrapHeight / 2 + SLOT / 2 + GAP },
              highlighted && styles.labelHighlighted,
              {
                // The popup supersedes the collapsed label rather than sitting
                // beside it — the number is the popup's own first line.
                opacity: placement === null || selected ? 0 : 1,
                color: palette.text,
                // A halo rather than a plate: map tiles run from pale sand to
                // dark green under the same label.
                textShadowColor: palette.background,
              },
            ]}
          >
            {label}
          </Text>

          {/*
            The popup. Mounted at all times and hidden, exactly like the label,
            and for the harder version of the same reason: this one would
            otherwise mount and unmount on every tap.
          */}
          <View
            testID={`bus-popup-${bus.vehicle.number}`}
            style={[
              styles.detail,
              { left: (wrapWidth - DETAIL_WIDTH) / 2 },
              placement === "above"
                ? { bottom: wrapHeight / 2 + SLOT / 2 + GAP }
                : { top: wrapHeight / 2 + SLOT / 2 + GAP },
              {
                opacity: selected ? 1 : 0,
                backgroundColor: palette.background,
                borderColor: palette.border,
              },
            ]}
          >
            {detail.map((line, index) => (
              <Text
                key={line + String(index)}
                numberOfLines={1}
                style={[
                  styles.detailLine,
                  index === 0 && styles.detailNumber,
                  { color: palette.text },
                ]}
              >
                {line}
              </Text>
            ))}
            {/*
              Where it is going next, in the stop layer's own hue so the line
              reads as being about a pin rather than about the bus.

              **Always mounted, empty when there is none.** Mounting it only
              when there was something to say resized the annotation view
              mid-life, and MapKit placed the resized annotation somewhere else
              entirely — buses jumping to random locations on tap, reported
              2026-08-10. It is the same fault as the label that used to
              teleport markers to the screen's corner, and the same fix.
            */}
            <Text
              numberOfLines={1}
              style={[
                styles.detailLine,
                { color: palette.pin, opacity: nextStop === null ? 0 : 1 },
              ]}
            >
              {nextStop === null ? " " : `Next: ${nextStop.stop_name}`}
            </Text>
          </View>
        </View>
      </Marker>
    )
  },
  // The drawn text folds in everything that can change the strings; the rest is
  // what changes the shape.
  (before, after) =>
    textOf(before) === textOf(after) &&
    before.highlighted === after.highlighted &&
    before.selected === after.selected &&
    before.placement === after.placement &&
    before.nextStop?.stop_id === after.nextStop?.stop_id &&
    before.onPress === after.onPress &&
    before.onPressNextStop === after.onPressNextStop &&
    adherenceOf(before.bus.vehicle.adherence) ===
      adherenceOf(after.bus.vehicle.adherence) &&
    before.bus.vehicle.position.lat === after.bus.vehicle.position.lat &&
    before.bus.vehicle.position.lon === after.bus.vehicle.position.lon,
)

const styles = StyleSheet.create({
  wrap: {
    width: SLOT,
    height: SLOT,
    alignItems: "center",
    justifyContent: "center",
  },
  /**
   * Big enough to enclose the popup on either side of the dot, and symmetric so
   * the dot stays at the wrapper's center and therefore on its coordinate.
   */
  wrapSelected: {
    width: DETAIL_WIDTH,
    height: SLOT + 2 * (DETAIL_HEIGHT + GAP),
  },
  // `borderWidth` and `borderColor` are set at the call site — they carry the
  // adherence ring.
  dot: {},
  label: {
    position: "absolute",
    width: WIDTH,
    height: LABEL_HEIGHT,
    fontSize: 11,
    lineHeight: 14,
    fontWeight: "600",
    textAlign: "center",
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 4,
  },
  labelHighlighted: { fontWeight: "800" },
  detail: {
    position: "absolute",
    width: DETAIL_WIDTH,
    paddingVertical: DETAIL_PADDING,
    paddingHorizontal: 8,
    borderRadius: 8,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: "center",
  },
  detailLine: {
    height: DETAIL_LINE_HEIGHT,
    fontSize: 11,
    lineHeight: DETAIL_LINE_HEIGHT,
    textAlign: "center",
  },
  detailNumber: { fontWeight: "800" },
})
