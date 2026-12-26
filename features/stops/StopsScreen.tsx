import { useState } from "react"
import { FlatList, StyleSheet, Text, TextInput, View } from "react-native"
import { SafeAreaView } from "react-native-safe-area-context"
import { Attribution } from "@/components/Attribution"
import { feedValidity, formatFeedDate } from "@/data/gtfs/feedValidity"
import { stopCode } from "@/data/gtfs/names"
import { useGtfsQueries } from "@/data/gtfs/queries"
import { plainText } from "@/data/gtfs/searchTerms"
import type { Stop } from "@/data/gtfs/types"
import { useRoutesByStop } from "@/data/gtfs/useRoutesByStop"
import { toggleFavorite, useFavorites } from "@/features/favorites/useFavorites"
import { useStarredStops } from "@/features/favorites/useStarredStops"
import { FilterChips } from "@/features/search/FilterChips"
import { RouteRow } from "@/features/search/RouteRow"
import { SearchStatus } from "@/features/search/SearchStatus"
import {
  useSearch,
  type SearchFilter,
  type SearchResult,
} from "@/features/search/useSearch"
import { openRoute, openStop } from "@/features/navigation"
import { useTheme } from "@/lib/theme"
import { useQuery } from "@/lib/useQuery"
import { StopRow } from "./StopRow"

export const NOTICES = {
  noFavorites: "No saved stops yet",
  noFavoritesHint:
    "Search for a stop by number or name, then tap its star to keep it here.",
  routesHint: "Search for a route by number or name.",
  databaseFailed: "Something went wrong reading the stop list on this device.",
  favoritesFailed: "Something went wrong reading your saved favorites.",
} as const

const FILTERS: readonly SearchFilter[] = ["stops", "routes"]

/** The starred stops that match go first. With no query, that's all of them. */
function listFor(
  found: readonly SearchResult[],
  starred: readonly Stop[],
  query: string,
): SearchResult[] {
  const pinned = starred.filter(stop => matches(stop, query))
  const pinnedIds = new Set(pinned.map(stop => stop.stop_id))
  return [
    ...pinned.map(stop => ({ kind: "stop", stop }) as const),
    ...found.filter(
      result => result.kind === "route" || !pinnedIds.has(result.stop.stop_id),
    ),
  ]
}

function matches(stop: Stop, query: string): boolean {
  const text = plainText(query)
  return /^\d+$/.test(text)
    ? stop.stop_code.startsWith(text) || stop.stop_id.startsWith(text)
    : plainText(stop.stop_name).includes(text)
}

const keyOf = (result: SearchResult): string =>
  result.kind === "stop"
    ? `stop:${result.stop.stop_id}`
    : `route:${result.route.route_id}`

/** Says when the bundled stops are older than they were meant to be used. */
function ExpiredNotice() {
  const { palette } = useTheme()
  const { feedEndDate } = useGtfsQueries()
  const { data = null } = useQuery("feed", feedEndDate)
  const validity = feedValidity(data, new Date())
  if (validity.state !== "expired") return null
  return (
    <View style={[styles.expired, { borderColor: palette.border }]}>
      <Text style={[styles.expiredText, { color: palette.muted }]}>
        Stop names and locations on this device were published for service
        through {formatFeedDate(validity.endsOn)}. A few may have changed since.
      </Text>
    </View>
  )
}

function NoFavorites() {
  const { palette } = useTheme()
  return (
    <View style={styles.empty}>
      <Text style={[styles.emptyTitle, { color: palette.text }]}>
        {NOTICES.noFavorites}
      </Text>
      <Text style={[styles.emptyHint, { color: palette.muted }]}>
        {NOTICES.noFavoritesHint}
      </Text>
    </View>
  )
}

/** Saved stops, and a search for any other stop or route. */
export function StopsScreen() {
  const { palette } = useTheme()
  const [query, setQuery] = useState("")
  const [filter, setFilter] = useState<SearchFilter>("stops")
  const onRoutes = filter === "routes"

  const search = useSearch(query, filter)
  const starred = useStarredStops()
  const { codes: starredCodes } = useFavorites()
  const results = listFor(search.results, onRoutes ? [] : starred.stops, query)
  const { routesByStop, failed: routesFailed } = useRoutesByStop(
    results.flatMap(result => (result.kind === "stop" ? result.stop : [])),
  )

  const problem =
    starred.status === "failed" || routesFailed
      ? NOTICES.databaseFailed
      : starred.status === "unreadable"
        ? NOTICES.favoritesFailed
        : null
  const isIdle = query.trim() === ""

  return (
    <SafeAreaView
      edges={["top", "left", "right"]}
      style={[styles.fill, { backgroundColor: palette.background }]}
    >
      <TextInput
        value={query}
        onChangeText={setQuery}
        placeholder={onRoutes ? "Route number or name" : "Stop number or name"}
        placeholderTextColor={palette.muted}
        accessibilityLabel={`Find a ${onRoutes ? "route" : "stop"} by number or name`}
        style={[
          styles.field,
          { color: palette.text, borderColor: palette.border },
        ]}
        autoCorrect={false}
        autoCapitalize="none"
        clearButtonMode="while-editing"
        inputMode="search"
      />
      <FilterChips filters={FILTERS} selected={filter} onSelect={setFilter} />

      {problem === null ? null : (
        <Text style={[styles.notice, { color: palette.warning }]}>
          {problem}
        </Text>
      )}
      <ExpiredNotice />
      {/* A starred stop can match even when the search itself found nothing. */}
      {isIdle || (search.status === "done" && results.length > 0) ? null : (
        <SearchStatus
          query={query}
          filter={filter}
          filters={FILTERS}
          search={search}
          onSwitchFilter={setFilter}
        />
      )}
      {isIdle && onRoutes ? (
        <Text style={[styles.notice, { color: palette.muted }]}>
          {NOTICES.routesHint}
        </Text>
      ) : null}
      {isIdle &&
      !onRoutes &&
      starred.status === "ready" &&
      starred.stops.length === 0 ? (
        <NoFavorites />
      ) : null}

      <FlatList
        testID="stops-list"
        data={results}
        style={styles.fill}
        keyExtractor={keyOf}
        automaticallyAdjustKeyboardInsets
        keyboardDismissMode="interactive"
        keyboardShouldPersistTaps="handled"
        renderItem={({ item }) =>
          item.kind === "route" ? (
            <RouteRow route={item.route} onPress={openRoute} />
          ) : (
            <StopRow
              stop={item.stop}
              routes={routesByStop.get(item.stop.stop_id) ?? []}
              starred={starredCodes.includes(stopCode(item.stop))}
              onToggleStar={toggleFavorite}
              onPress={() => openStop(item.stop)}
              onPressRoute={openRoute}
            />
          )
        }
      />
      <Attribution />
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  field: {
    margin: 16,
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 10,
    fontSize: 16,
  },
  notice: { paddingHorizontal: 16, paddingVertical: 12, fontSize: 14 },
  expired: {
    marginHorizontal: 16,
    marginBottom: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 10,
  },
  expiredText: { fontSize: 13, lineHeight: 18 },
  empty: { paddingHorizontal: 24, paddingTop: 8, paddingBottom: 16, gap: 6 },
  emptyTitle: { fontSize: 17, fontWeight: "600" },
  emptyHint: { fontSize: 14, lineHeight: 20 },
})
