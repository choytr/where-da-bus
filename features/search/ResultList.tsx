import type { ReactNode } from "react"
import { FlatList, Pressable, StyleSheet, Text, View } from "react-native"
import { stopCode } from "@/data/gtfs/names"
import type { RouteSummary, Stop } from "@/data/gtfs/types"
import { useTheme } from "@/lib/theme"
import { RouteRow } from "./RouteRow"
import { SearchStatus, type SearchStatusProps } from "./SearchStatus"
import type { SearchFilter } from "./useSearch"

const HINTS: Record<SearchFilter, string> = {
  address: "Type an address, then search.",
  stops: "Search for a stop by number or name.",
  routes: "Search for a route by number or name.",
}

export type ResultListProps = SearchStatusProps & {
  onSelectStop: (stop: Stop) => void
  onSelectRoute: (route: RouteSummary) => void
  header?: ReactNode
}

export function ResultList({
  onSelectStop,
  onSelectRoute,
  header,
  ...status
}: ResultListProps) {
  const { palette } = useTheme()
  return (
    <View style={styles.fill}>
      {header}
      <SearchStatus {...status} />
      {status.query.trim() === "" ? (
        <Text style={[styles.hint, { color: palette.muted }]}>
          {HINTS[status.filter]}
        </Text>
      ) : null}
      <FlatList
        testID="search-results"
        data={status.search.results}
        style={styles.fill}
        keyExtractor={result =>
          result.kind === "stop"
            ? `stop:${result.stop.stop_id}`
            : `route:${result.route.route_id}`
        }
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        renderItem={({ item }) =>
          item.kind === "route" ? (
            <RouteRow route={item.route} onPress={onSelectRoute} />
          ) : (
            <StopResult stop={item.stop} onPress={onSelectStop} />
          )
        }
      />
    </View>
  )
}

function StopResult({
  stop,
  onPress,
}: {
  stop: Stop
  onPress: (stop: Stop) => void
}) {
  const { palette } = useTheme()
  const code = stopCode(stop)
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${stop.stop_name}, stop ${code}`}
      onPress={() => onPress(stop)}
      style={[styles.stop, { borderBottomColor: palette.border }]}
    >
      <Text style={[styles.name, { color: palette.text }]}>
        {stop.stop_name}
      </Text>
      <Text style={[styles.code, { color: palette.muted }]}>Stop {code}</Text>
    </Pressable>
  )
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  hint: { paddingHorizontal: 16, paddingVertical: 12, fontSize: 14 },
  stop: {
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  name: { fontSize: 16, fontWeight: "600" },
  code: { fontSize: 13, marginTop: 2, fontVariant: ["tabular-nums"] },
})
