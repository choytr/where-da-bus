import { useEffect } from "react"
import {
  RefreshControl,
  SectionList,
  StyleSheet,
  Text,
  View,
} from "react-native"
import { useSafeAreaInsets } from "react-native-safe-area-context"
import { ATTRIBUTION_GAP, Attribution } from "@/components/Attribution"
import { FailedScreen, LoadingScreen } from "@/components/FullScreenNotice"
import { SectionHeading } from "@/components/SectionHeading"
import { useGtfsQueries } from "@/data/gtfs/queries"
import { useRoutesByStop } from "@/data/gtfs/useRoutesByStop"
import type { TheBusClient } from "@/data/thebus"
import { metersBetween } from "@/lib/distance"
import { openRoute } from "@/features/navigation"
import { useTheme } from "@/lib/theme"
import { useLocation } from "@/lib/useLocation"
import { useQuery } from "@/lib/useQuery"
import { ArrivalRow } from "./ArrivalRow"
import { ArrivalsHeader } from "./ArrivalsHeader"
import { NOTICES, describeFailure, serviceNotice } from "./notices"
import { useArrivalBoard } from "./useArrivalBoard"
import { useReportingVehicles } from "./useReportingVehicles"

export function ArrivalsScreen({
  stopCode,
  client,
}: {
  stopCode: string
  client: TheBusClient
}) {
  const { palette } = useTheme()
  const insets = useSafeAreaInsets()
  const view = useArrivalBoard(stopCode, client)
  const vehicles = useReportingVehicles(client)

  const { searchByCode } = useGtfsQueries()
  const stopQuery = useQuery(stopCode, () => searchByCode(stopCode))
  const stop = stopQuery.data ?? null
  const { routesByStop } = useRoutesByStop(stop === null ? [] : [stop])

  const { coords, requestIfAllowed } = useLocation()
  useEffect(() => {
    void requestIfAllowed()
  }, [requestIfAllowed])

  if (view.board === null) {
    return view.failure === null || view.loading ? (
      <LoadingScreen text={NOTICES.loading} />
    ) : (
      <FailedScreen
        text={describeFailure(view.failure)}
        onRetry={view.refresh}
      />
    )
  }

  const service = serviceNotice(stop, view.phoneNow)
  const unknownStop = stopQuery.status === "ready" ? NOTICES.unknownStop : " "
  return (
    <View style={[styles.fill, { backgroundColor: palette.background }]}>
      <SectionList
        testID="arrivals-list"
        style={styles.fill}
        contentContainerStyle={styles.content}
        sections={view.sections}
        keyExtractor={arrival => arrival.id}
        stickySectionHeadersEnabled={false}
        refreshControl={
          <RefreshControl
            refreshing={view.refreshing}
            onRefresh={view.refresh}
            tintColor={palette.muted}
          />
        }
        ListHeaderComponent={
          <View style={styles.header}>
            <ArrivalsHeader
              stopName={stop?.stop_name ?? unknownStop}
              stopCode={stopCode}
              meters={
                stop === null || coords === null
                  ? null
                  : metersBetween(coords, stop)
              }
              serviceNotice={service}
              routes={routesByStop.get(stop?.stop_id ?? "") ?? []}
              onPressRoute={openRoute}
              view={view}
            />
          </View>
        }
        renderSectionHeader={({ section }) => (
          <SectionHeading title={section.title} />
        )}
        renderItem={({ item }) => (
          <ArrivalRow
            arrival={item}
            clock={view.clock}
            stopId={stop?.stop_id ?? null}
            vehicles={vehicles}
          />
        )}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Text style={[styles.emptyText, { color: palette.text }]}>
              {NOTICES.empty}
            </Text>
            {service === null ? (
              <Text style={[styles.emptyHint, { color: palette.muted }]}>
                {NOTICES.emptyHint}
              </Text>
            ) : null}
          </View>
        }
      />
      <View style={{ paddingBottom: insets.bottom }}>
        <Attribution />
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  content: { paddingBottom: ATTRIBUTION_GAP },
  header: { paddingBottom: 4 },
  empty: { paddingHorizontal: 16, paddingTop: 24, gap: 6 },
  emptyText: { fontSize: 16, fontWeight: "600" },
  emptyHint: { fontSize: 14, lineHeight: 20 },
})
