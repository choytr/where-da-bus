import { StyleSheet, Text } from "react-native"
import { BottomSheetFlatList } from "@gorhom/bottom-sheet"
import { ATTRIBUTION_GAP } from "@/components/Attribution"
import { stopCode } from "@/data/gtfs/names"
import type { RouteSummary, StopWithDistance } from "@/data/gtfs/types"
import { useRoutesByStop } from "@/data/gtfs/useRoutesByStop"
import { toggleFavorite, useFavorites } from "@/features/favorites/useFavorites"
import { StopRow } from "@/features/stops/StopRow"
import { useTheme } from "@/lib/theme"
import type { Query } from "@/lib/useQuery"
import { Band, headingStyle } from "./Band"

const NOTICES = {
  idle: "",
  loading: "Looking for stops…",
  ready: "No stops within walking distance of here.",
  failed: "Could not read the stop list on this device.",
} as const

/** The stops around the anchor, nearest first. */
export function NearbyStops({
  stops,
  status,
  onSelect,
  onPressRoute,
}: {
  stops: readonly StopWithDistance[]
  status: Query<unknown>["status"]
  onSelect: (stop: StopWithDistance) => void
  onPressRoute: (route: RouteSummary) => void
}) {
  const { palette } = useTheme()
  const { routesByStop } = useRoutesByStop(stops)
  const { codes: starredCodes } = useFavorites()
  return (
    <>
      <Band>
        <Text
          accessibilityRole="header"
          style={[headingStyle, { color: palette.text }]}
        >
          Nearby Stops
        </Text>
      </Band>
      <BottomSheetFlatList
        testID="nearby-stops"
        style={styles.list}
        contentContainerStyle={styles.content}
        // After a failure, these are still the stops around the last anchor.
        data={status === "failed" ? [] : stops}
        keyExtractor={stop => stop.stop_id}
        renderItem={({ item }) => (
          <StopRow
            stop={item}
            routes={routesByStop.get(item.stop_id) ?? []}
            meters={item.meters}
            starred={starredCodes.includes(stopCode(item))}
            onToggleStar={toggleFavorite}
            onPress={() => onSelect(item)}
            onPressRoute={onPressRoute}
            canShowOnMap={false}
          />
        )}
        ListEmptyComponent={
          <Text
            style={[
              styles.notice,
              { color: status === "failed" ? palette.warning : palette.muted },
            ]}
          >
            {NOTICES[status]}
          </Text>
        }
      />
    </>
  )
}

const styles = StyleSheet.create({
  list: { flex: 1 },
  content: { paddingBottom: ATTRIBUTION_GAP },
  notice: {
    paddingHorizontal: 16,
    paddingTop: 8,
    fontSize: 14,
    lineHeight: 20,
  },
})
