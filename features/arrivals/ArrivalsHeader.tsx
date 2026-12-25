import { StyleSheet, Text, View } from "react-native"
import { RouteChips } from "@/components/RouteChips"
import type { RouteSummary } from "@/data/gtfs/types"
import { formatDistance } from "@/lib/distance"
import { useTheme } from "@/lib/theme"
import { ageLabel } from "./format"
import { NOTICES, describeFailure } from "./notices"
import type { ArrivalBoardView } from "./useArrivalBoard"

export type ArrivalsHeaderProps = {
  stopName: string
  stopCode: string
  meters: number | null
  /** That the stop has no service any more, or soon won't. */
  serviceNotice: string | null
  routes: readonly RouteSummary[]
  onPressRoute: (route: RouteSummary) => void
  view: ArrivalBoardView
}

/** Which stop this is, which routes serve it, and how old the times are. */
export function ArrivalsHeader({
  stopName,
  stopCode,
  meters,
  serviceNotice,
  routes,
  onPressRoute,
  view: { board, failure, phoneNow },
}: ArrivalsHeaderProps) {
  const { palette } = useTheme()
  return (
    <View>
      <View style={styles.header}>
        <Text style={[styles.name, { color: palette.text }]}>{stopName}</Text>
        <Text style={[styles.code, { color: palette.muted }]}>
          Stop {stopCode}
        </Text>
        {serviceNotice === null ? null : (
          <Text style={[styles.service, { color: palette.warning }]}>
            {serviceNotice}
          </Text>
        )}
        {board === null ? null : (
          <Text style={[styles.age, { color: palette.muted }]}>
            Updated {ageLabel(board.receivedAt, phoneNow)}
          </Text>
        )}
        {board === null || failure === null ? null : (
          <View style={[styles.banner, { backgroundColor: palette.bannerBg }]}>
            <Text style={[styles.bannerText, { color: palette.bannerText }]}>
              {describeFailure(failure)} {NOTICES.stale}
            </Text>
          </View>
        )}
      </View>
      <View style={styles.meta}>
        {meters === null ? null : (
          <Text style={[styles.distance, { color: palette.muted }]}>
            {formatDistance(meters)}
          </Text>
        )}
        <RouteChips routes={routes} onPress={onPressRoute} />
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  header: { paddingHorizontal: 16, paddingTop: 12, paddingBottom: 8 },
  name: { fontSize: 20, fontWeight: "700" },
  code: { fontSize: 13, marginTop: 2, fontVariant: ["tabular-nums"] },
  service: { fontSize: 14, fontWeight: "600", marginTop: 6 },
  age: { fontSize: 12, marginTop: 6, fontVariant: ["tabular-nums"] },
  banner: { marginTop: 10, padding: 10, borderRadius: 8 },
  bannerText: { fontSize: 13, lineHeight: 18 },
  meta: { paddingHorizontal: 16, gap: 8 },
  distance: { fontSize: 13, fontVariant: ["tabular-nums"] },
})
