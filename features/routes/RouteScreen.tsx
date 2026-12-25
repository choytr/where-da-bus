import { Pressable, SectionList, StyleSheet, Text, View } from "react-native"
import { useSafeAreaInsets } from "react-native-safe-area-context"
import { ATTRIBUTION_GAP, Attribution } from "@/components/Attribution"
import { FailedScreen, LoadingScreen } from "@/components/FullScreenNotice"
import { OrderedStopRow } from "@/components/OrderedStopRow"
import { SectionHeading } from "@/components/SectionHeading"
import { directionTitle, routeTitle } from "@/data/gtfs/names"
import { useGtfsQueries } from "@/data/gtfs/queries"
import type { RouteSummary, Stop } from "@/data/gtfs/types"
import { openStop } from "@/features/navigation"
import { showRowMenu } from "@/lib/rowMenu"
import { showOnMap } from "@/lib/showOnMap"
import { useTheme } from "@/lib/theme"
import { useQuery } from "@/lib/useQuery"

export const NOTICES = {
  loading: "Loading route…",
  failed: "Something went wrong reading the route list on this device.",
  unknownRoute: "That route is not in the bundled route data.",
  noStops: "No stops are recorded for this route.",
} as const

/** A route's stops in both directions, from the bundled data. */
export function RouteScreen({ routeId }: { routeId: string }) {
  const { palette, scheme } = useTheme()
  const insets = useSafeAreaInsets()
  const { routeById, routeDirections } = useGtfsQueries()
  const { status, data, reload } = useQuery(routeId, () =>
    Promise.all([routeById(routeId), routeDirections(routeId)]),
  )

  if (status === "failed") {
    return <FailedScreen text={NOTICES.failed} onRetry={reload} />
  }
  if (data === undefined) return <LoadingScreen text={NOTICES.loading} />

  const [route, directions] = data
  const openMenu = (stop: Stop) => {
    const showStop = () => showOnMap({ kind: "stop", stopId: stop.stop_id })
    showRowMenu([{ label: "Show stop on map", run: showStop }], scheme)
  }

  return (
    <View style={[styles.fill, { backgroundColor: palette.background }]}>
      <SectionList
        testID="route-stops"
        style={styles.fill}
        contentContainerStyle={styles.content}
        sections={directions
          .filter(direction => direction.stops.length > 0)
          .map(direction => ({
            title: directionTitle(direction),
            data: direction.stops,
          }))}
        // A loop serves the same stop twice.
        keyExtractor={(stop, index) => `${stop.stop_id}-${index}`}
        stickySectionHeadersEnabled={false}
        ListHeaderComponent={<Header route={route} />}
        renderSectionHeader={({ section }) => (
          <SectionHeading title={section.title} />
        )}
        renderItem={({ item, index }) => (
          <OrderedStopRow
            stop={item}
            position={index + 1}
            accessibilityLabel={`Arrivals at ${item.stop_name}`}
            onPress={() => openStop(item)}
            onLongPress={() => openMenu(item)}
          />
        )}
        ListEmptyComponent={
          route === null ? undefined : (
            <Text style={[styles.empty, { color: palette.muted }]}>
              {NOTICES.noStops}
            </Text>
          )
        }
      />
      <View style={{ paddingBottom: insets.bottom }}>
        <Attribution />
      </View>
    </View>
  )
}

function Header({ route }: { route: RouteSummary | null }) {
  const { palette } = useTheme()
  if (route === null) {
    return (
      <View style={styles.header}>
        <Text style={[styles.name, { color: palette.text }]}>
          {NOTICES.unknownRoute}
        </Text>
      </View>
    )
  }
  return (
    <View style={styles.header}>
      <Text style={[styles.name, { color: palette.text }]}>
        {routeTitle(route)}
      </Text>
      {route.short_name === "" ? null : (
        <Text style={[styles.longName, { color: palette.muted }]}>
          {route.long_name}
        </Text>
      )}
      <Pressable
        accessibilityRole="button"
        onPress={() => showOnMap({ kind: "route", routeId: route.route_id })}
        style={[styles.showOnMap, { borderColor: palette.border }]}
      >
        <View style={[styles.line, { backgroundColor: palette.route }]} />
        <Text style={[styles.showOnMapText, { color: palette.text }]}>
          Show route on map
        </Text>
      </Pressable>
    </View>
  )
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  content: { paddingBottom: ATTRIBUTION_GAP },
  header: { paddingHorizontal: 16, paddingTop: 12, paddingBottom: 8 },
  name: { fontSize: 20, fontWeight: "700" },
  longName: { fontSize: 14, marginTop: 2 },
  showOnMap: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    gap: 8,
    marginTop: 12,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
  },
  showOnMapText: { fontSize: 14, fontWeight: "600" },
  line: { width: 14, height: 3, borderRadius: 2 },
  empty: { paddingHorizontal: 16, paddingTop: 24, fontSize: 14 },
})
