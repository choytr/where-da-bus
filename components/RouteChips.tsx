import { Pressable, StyleSheet, Text, View } from "react-native"
import { routeLabel, routeTitle } from "@/data/gtfs/names"
import type { RouteSummary } from "@/data/gtfs/types"
import { useTheme } from "@/lib/theme"

/** The routes that serve a stop, each opening that route. */
export function RouteChips({
  routes,
  onPress,
}: {
  routes: readonly RouteSummary[]
  onPress: (route: RouteSummary) => void
}) {
  const { palette } = useTheme()
  return (
    <View style={styles.row}>
      {routes.map(route => (
        <Pressable
          key={route.route_id}
          accessibilityRole="button"
          accessibilityLabel={routeTitle(route)}
          onPress={() => onPress(route)}
          hitSlop={6}
          style={[styles.chip, { backgroundColor: palette.chip }]}
        >
          <Text style={[styles.text, { color: palette.text }]}>
            {routeLabel(route)}
          </Text>
        </Pressable>
      ))}
    </View>
  )
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  chip: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  text: { fontSize: 13, fontWeight: "600", fontVariant: ["tabular-nums"] },
})
