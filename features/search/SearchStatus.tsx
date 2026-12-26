import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native"
import { useTheme } from "@/lib/theme"
import { nudgeFor } from "./nudge"
import type { Search, SearchFilter } from "./useSearch"

const NOTHING_FOUND = {
  address: "No stops match that.",
  stops: "No stops match that.",
  routes: "No routes match that.",
} as const

export type SearchStatusProps = {
  query: string
  filter: SearchFilter
  filters: readonly SearchFilter[]
  search: Search
  onSwitchFilter: (filter: SearchFilter) => void
}

/** What the search is doing, or what else to try if it found nothing. */
export function SearchStatus({
  query,
  filter,
  filters,
  search,
  onSwitchFilter,
}: SearchStatusProps) {
  const { palette } = useTheme()
  const nudge = nudgeFor({ query, filter, filters, search })

  if (nudge !== null) {
    return (
      <Pressable
        accessibilityRole="button"
        onPress={() => onSwitchFilter(nudge.to)}
        style={[styles.nudge, { borderColor: palette.border }]}
      >
        <Text style={[styles.nudgeText, { color: palette.text }]}>
          {nudge.text}
        </Text>
      </Pressable>
    )
  }
  if (search.status === "running") {
    return (
      <View style={styles.running}>
        <ActivityIndicator />
        <Text style={[styles.text, { color: palette.muted }]}>Searching…</Text>
      </View>
    )
  }
  if (search.status === "failed") {
    return (
      <Text style={[styles.text, { color: palette.warning }]}>
        Could not search the stop list on this device.
      </Text>
    )
  }
  if (search.status === "done" && search.results.length === 0) {
    return (
      <Text style={[styles.text, { color: palette.muted }]}>
        {NOTHING_FOUND[filter]}
      </Text>
    )
  }
  return null
}

const styles = StyleSheet.create({
  nudge: {
    marginHorizontal: 16,
    marginBottom: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: StyleSheet.hairlineWidth,
  },
  nudgeText: { fontSize: 14, lineHeight: 19 },
  running: { flexDirection: "row", alignItems: "center", paddingLeft: 16 },
  text: { paddingHorizontal: 16, paddingVertical: 12, fontSize: 14 },
})
