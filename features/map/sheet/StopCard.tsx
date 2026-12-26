import { useEffect, useEffectEvent } from "react"
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native"
import { BottomSheetSectionList } from "@gorhom/bottom-sheet"
import { ATTRIBUTION_GAP } from "@/components/Attribution"
import { RetryButton } from "@/components/RetryButton"
import { SectionHeading } from "@/components/SectionHeading"
import { StarButton } from "@/components/StarButton"
import { routeTitle, stopCode } from "@/data/gtfs/names"
import type { RouteSummary, Stop } from "@/data/gtfs/types"
import { useRoutesByStop } from "@/data/gtfs/useRoutesByStop"
import type { Arrival, TheBusClient } from "@/data/thebus"
import { ArrivalRow } from "@/features/arrivals/ArrivalRow"
import { ArrivalsHeader } from "@/features/arrivals/ArrivalsHeader"
import {
  NOTICES,
  describeFailure,
  serviceNotice,
} from "@/features/arrivals/notices"
import {
  useArrivalBoard,
  type ArrivalBoardView,
} from "@/features/arrivals/useArrivalBoard"
import { useReportingVehicles } from "@/features/arrivals/useReportingVehicles"
import { toggleFavorite, useFavorites } from "@/features/favorites/useFavorites"
import { useTheme } from "@/lib/theme"
import { Band } from "./Band"

function Empty({
  view,
  canHint,
}: {
  view: ArrivalBoardView
  /** False if the header already says why there are no buses. */
  canHint: boolean
}) {
  const { palette } = useTheme()
  if (view.loading) {
    return (
      <View style={[styles.empty, styles.loading]}>
        <ActivityIndicator />
        <Text style={[styles.hint, { color: palette.muted }]}>
          {NOTICES.loading}
        </Text>
      </View>
    )
  }
  if (view.board === null) {
    return (
      <View style={styles.empty}>
        {view.failure === null ? null : (
          <Text style={[styles.title, { color: palette.text }]}>
            {describeFailure(view.failure)}
          </Text>
        )}
        <RetryButton onPress={view.refresh} />
      </View>
    )
  }
  return (
    <View style={styles.empty}>
      <Text style={[styles.title, { color: palette.text }]}>
        {NOTICES.empty}
      </Text>
      {canHint ? (
        <Text style={[styles.hint, { color: palette.muted }]}>
          {NOTICES.emptyHint}
        </Text>
      ) : null}
    </View>
  )
}

export type StopCardProps = {
  stop: Stop
  /** From the anchor, or null if that is the stop itself. */
  meters: number | null
  client: TheBusClient
  /** The route on the map, which is what the back button returns to. */
  route: RouteSummary | null
  onBack: () => void
  onPressRoute: (route: RouteSummary) => void
  /** Without it, a tap on an arrival first puts its route on the map. */
  onSelectArrival?: (arrival: Arrival) => void
  selectedTripId: string | null
  /** The trip to select as soon as it is on the board. */
  awaitedTripId: string | null
  /** The trip whose bus should be on the map, but isn't. */
  missingTripId: string | null
}

/** The arrivals at the stop selected on the map. */
export function StopCard({
  stop,
  meters,
  client,
  route,
  onBack,
  onPressRoute,
  onSelectArrival,
  selectedTripId,
  awaitedTripId,
  missingTripId,
}: StopCardProps) {
  const { palette } = useTheme()
  const code = stopCode(stop)
  const view = useArrivalBoard(code, client)
  const service = serviceNotice(stop, view.phoneNow)
  const vehicles = useReportingVehicles(client)
  const { routesByStop } = useRoutesByStop([stop])
  const { codes: starredCodes } = useFavorites()

  const awaited =
    awaitedTripId === null
      ? undefined
      : view.board?.arrivals.find(({ tripId }) => tripId === awaitedTripId)
  const select = useEffectEvent((arrival: Arrival) =>
    onSelectArrival?.(arrival),
  )
  useEffect(() => {
    if (awaited !== undefined) select(awaited)
  }, [awaited])

  const back = route === null ? "Nearby" : routeTitle(route)
  return (
    <>
      <Band>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Back to ${route === null ? "nearby stops" : back}`}
          onPress={onBack}
          hitSlop={12}
        >
          <Text style={[styles.back, { color: palette.text }]}>‹ {back}</Text>
        </Pressable>
        <StarButton
          stop={stop}
          starred={starredCodes.includes(code)}
          onToggle={toggleFavorite}
        />
      </Band>
      <BottomSheetSectionList
        testID="stop-card-arrivals"
        style={styles.list}
        contentContainerStyle={styles.content}
        sections={[...view.sections]}
        keyExtractor={arrival => arrival.id}
        stickySectionHeadersEnabled={false}
        ListHeaderComponent={
          <ArrivalsHeader
            stopName={stop.stop_name}
            stopCode={code}
            meters={meters}
            serviceNotice={service}
            routes={routesByStop.get(stop.stop_id) ?? []}
            onPressRoute={onPressRoute}
            view={view}
          />
        }
        renderSectionHeader={({ section }) => (
          <SectionHeading title={section.title} />
        )}
        renderItem={({ item }) => (
          <ArrivalRow
            arrival={item}
            clock={view.clock}
            stopId={stop.stop_id}
            vehicles={vehicles}
            onSelect={onSelectArrival}
            selected={item.tripId === selectedTripId}
            busMissing={item.tripId === missingTripId}
          />
        )}
        ListEmptyComponent={<Empty view={view} canHint={service === null} />}
      />
    </>
  )
}

const styles = StyleSheet.create({
  back: { fontSize: 16, fontWeight: "600" },
  list: { flex: 1 },
  content: { paddingBottom: ATTRIBUTION_GAP },
  empty: {
    paddingHorizontal: 16,
    paddingTop: 16,
    gap: 8,
    alignItems: "flex-start",
  },
  loading: { flexDirection: "row", alignItems: "center" },
  title: { fontSize: 16, fontWeight: "600" },
  hint: { fontSize: 14, lineHeight: 20 },
})
