import { Pressable, StyleSheet, Text, View } from "react-native"
import { routeTitle } from "@/data/gtfs/names"
import type { RouteSummary } from "@/data/gtfs/types"
import { showRowMenu } from "@/lib/rowMenu"
import { showOnMap } from "@/lib/showOnMap"
import { useTheme } from "@/lib/theme"

export function RouteRow({
  route,
  onPress,
}: {
  route: RouteSummary
  onPress: (route: RouteSummary) => void
}) {
  const { palette, scheme } = useTheme()
  const showRoute = () => showOnMap({ kind: "route", routeId: route.route_id })

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={routeTitle(route)}
      onPress={() => onPress(route)}
      onLongPress={() =>
        showRowMenu([{ label: "Show route on map", run: showRoute }], scheme)
      }
      style={[styles.row, { borderBottomColor: palette.border }]}
    >
      {route.short_name === "" ? null : (
        <View style={[styles.badge, { backgroundColor: palette.chip }]}>
          <Text style={[styles.number, { color: palette.text }]}>
            {route.short_name}
          </Text>
        </View>
      )}
      <Text style={[styles.name, { color: palette.text }]} numberOfLines={2}>
        {route.long_name}
      </Text>
    </Pressable>
  )
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  badge: {
    minWidth: 44,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  number: {
    fontSize: 15,
    fontWeight: "700",
    textAlign: "center",
    fontVariant: ["tabular-nums"],
  },
  name: { flex: 1, fontSize: 16 },
})
