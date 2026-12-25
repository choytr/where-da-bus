import { Pressable, StyleSheet, Text, View } from "react-native"
import { RouteChips } from "@/components/RouteChips"
import { StarButton } from "@/components/StarButton"
import { stopCode } from "@/data/gtfs/names"
import type { RouteSummary, Stop } from "@/data/gtfs/types"
import { formatDistance } from "@/lib/distance"
import { showOnMap } from "@/lib/showOnMap"
import { useTheme } from "@/lib/theme"
import { useRowMenu } from "@/lib/useRowMenu"

export type StopRowProps = {
  stop: Stop
  routes: readonly RouteSummary[]
  meters?: number
  starred: boolean
  onToggleStar: (stopId: string) => void
  onPress: () => void
  onPressRoute: (route: RouteSummary) => void
  /** False on the map itself. */
  canShowOnMap?: boolean
}

export function StopRow({
  stop,
  routes,
  meters,
  starred,
  onToggleStar,
  onPress,
  onPressRoute,
  canShowOnMap = true,
}: StopRowProps) {
  const { palette } = useTheme()
  const code = stopCode(stop)

  const showStop = {
    label: "Show stop on map",
    run: () => showOnMap({ kind: "stop", stopId: stop.stop_id }),
  }
  const { onLongPress, ...voiceOverActions } = useRowMenu([
    ...(canShowOnMap ? [showStop] : []),
    {
      label: starred ? "Remove from favorites" : "Add to favorites",
      run: () => onToggleStar(stop.stop_id),
    },
  ])

  return (
    <View style={[styles.row, { borderBottomColor: palette.border }]}>
      {/* VoiceOver can't reach a button inside another one. So the text is the
          button it sees, and this only takes the touches around the chips. */}
      <Pressable
        accessible={false}
        onPress={onPress}
        onLongPress={onLongPress}
        style={styles.main}
      >
        <View
          accessible
          accessibilityRole="button"
          accessibilityLabel={`Arrivals at ${stop.stop_name}, stop ${code}`}
          onAccessibilityTap={onPress}
          {...voiceOverActions}
        >
          <Text style={[styles.name, { color: palette.text }]}>
            {stop.stop_name}
          </Text>
          <View style={styles.meta}>
            <Text style={[styles.metaText, { color: palette.muted }]}>
              Stop {code}
            </Text>
            {meters === undefined ? null : (
              <Text style={[styles.metaText, { color: palette.muted }]}>
                {formatDistance(meters)}
              </Text>
            )}
          </View>
        </View>
        <View style={styles.routes}>
          <RouteChips routes={routes} onPress={onPressRoute} />
        </View>
      </Pressable>
      <StarButton
        stop={stop}
        starred={starred}
        onToggle={onToggleStar}
        style={styles.star}
      />
    </View>
  )
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "flex-start",
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  main: { flex: 1 },
  name: { fontSize: 16, fontWeight: "600" },
  meta: { flexDirection: "row", gap: 12, marginTop: 2 },
  metaText: { fontSize: 13, fontVariant: ["tabular-nums"] },
  routes: { marginTop: 8 },
  star: { paddingLeft: 12, paddingTop: 2 },
})
