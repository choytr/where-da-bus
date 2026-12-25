import { Pressable, StyleSheet, Text, View } from "react-native"
import type { Arrival, Vehicle } from "@/data/thebus"
import { hawaiiClock } from "@/lib/hawaiiTime"
import { showRowMenu } from "@/lib/rowMenu"
import { showOnMap } from "@/lib/showOnMap"
import { useTheme } from "@/lib/theme"
import { countdown, isOutOfDate, type BoardClock } from "./format"
import { canShowBus } from "./useReportingVehicles"

export type ArrivalRowProps = {
  arrival: Arrival
  clock: BoardClock
  /** Null if the stop isn't in the bundled data. */
  stopId: string | null
  /** Every bus that is reporting, or null while that isn't known. */
  vehicles: readonly Vehicle[] | null
  /** Replaces the usual tap, which shows the arrival on the map. */
  onSelect?: (arrival: Arrival) => void
  selected?: boolean
  /** The map looked for this arrival's bus and couldn't find it. */
  busMissing?: boolean
}

export function ArrivalRow({
  arrival,
  clock,
  stopId,
  vehicles,
  onSelect,
  selected = false,
  busMissing = false,
}: ArrivalRowProps) {
  const { palette, scheme } = useTheme()
  const hasBus = stopId !== null && canShowBus(arrival, vehicles)
  const outOfDate = isOutOfDate(arrival, clock)
  const isTracked = arrival.estimate === "live" && !busMissing && !outOfDate
  const time = countdown(arrival, clock)
  const clockTime = hawaiiClock(arrival.arrivesAt)

  const show = (tripId: string | null) =>
    showOnMap({
      kind: "arrival",
      routeName: arrival.route,
      headsign: arrival.headsign,
      stopId,
      tripId,
    })
  const showBus = () => show(arrival.tripId)
  const showRoute = () => show(null)

  const press = () => {
    if (onSelect !== undefined) onSelect(arrival)
    else if (hasBus) showBus()
    else showRoute()
  }

  const openMenu = () =>
    showRowMenu(
      [
        ...(hasBus ? [{ label: "Show live bus on map", run: showBus }] : []),
        { label: "Show route on map", run: showRoute },
      ],
      scheme,
    )

  const label = [
    `Route ${arrival.route} to ${arrival.headsign}`,
    time,
    `at ${clockTime}`,
    isTracked
      ? "tracked live"
      : busMissing
        ? "stopped reporting"
        : outOfDate
          ? "no recent update"
          : "scheduled, not tracked",
    ...(arrival.canceled ? ["canceled"] : []),
  ].join(", ")
  const hint = hasBus
    ? "Shows the bus on the map"
    : "Shows the route on the map"

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={onSelect === undefined ? hint : undefined}
      accessibilityState={onSelect === undefined ? undefined : { selected }}
      onPress={press}
      onLongPress={openMenu}
      style={[
        styles.row,
        { borderBottomColor: palette.border },
        selected && { backgroundColor: palette.section },
      ]}
    >
      <View style={styles.when}>
        <Text
          style={[
            styles.countdown,
            { color: arrival.canceled ? palette.muted : palette.text },
            arrival.canceled && styles.struck,
          ]}
        >
          {time}
        </Text>
        <Text style={[styles.clock, { color: palette.muted }]}>
          {clockTime}
        </Text>
      </View>

      <View style={styles.what}>
        <View style={styles.headline}>
          <View style={[styles.chip, { backgroundColor: palette.chip }]}>
            <Text style={[styles.chipText, { color: palette.text }]}>
              {arrival.route}
            </Text>
          </View>
          <Text
            numberOfLines={2}
            style={[styles.headsign, { color: palette.text }]}
          >
            {arrival.headsign}
          </Text>
        </View>
        {/* The dot and the words say it too, for anyone who can't see green. */}
        <Text
          style={[
            styles.status,
            { color: isTracked ? palette.live : palette.muted },
          ]}
        >
          {isTracked ? "● " : "○ "}
          {statusText(arrival, outOfDate, busMissing)}
        </Text>
        {arrival.canceled ? (
          <Text style={[styles.canceled, { color: palette.canceled }]}>
            Canceled
          </Text>
        ) : null}
      </View>
    </Pressable>
  )
}

function statusText(
  { estimate, vehicle }: Arrival,
  outOfDate: boolean,
  busMissing: boolean,
): string {
  if (busMissing && vehicle !== null) return `Bus ${vehicle} stopped reporting`
  if (outOfDate) return "No recent update"
  if (estimate === "scheduled") return "Scheduled · no GPS"
  return vehicle === null ? "Live" : `Live · Bus ${vehicle}`
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "flex-start",
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 14,
  },
  when: { width: 78 },
  countdown: { fontSize: 17, fontWeight: "700", fontVariant: ["tabular-nums"] },
  struck: { textDecorationLine: "line-through" },
  clock: { fontSize: 13, marginTop: 2, fontVariant: ["tabular-nums"] },
  what: { flex: 1 },
  headline: { flexDirection: "row", alignItems: "flex-start", gap: 8 },
  chip: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  chipText: { fontSize: 13, fontWeight: "700", fontVariant: ["tabular-nums"] },
  headsign: { flex: 1, fontSize: 15, fontWeight: "600" },
  status: { fontSize: 13, marginTop: 6 },
  canceled: { fontSize: 13, fontWeight: "700", marginTop: 4 },
})
