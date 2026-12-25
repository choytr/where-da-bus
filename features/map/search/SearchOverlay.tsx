import { useState } from "react"
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native"
import { useSafeAreaInsets } from "react-native-safe-area-context"
import { Attribution } from "@/components/Attribution"
import type { RouteSummary, Stop } from "@/data/gtfs/types"
import { FilterChips } from "@/features/search/FilterChips"
import { ResultList } from "@/features/search/ResultList"
import { useSearch, type SearchFilter } from "@/features/search/useSearch"
import type { Coords } from "@/lib/distance"
import { useTheme } from "@/lib/theme"
import { AddressAnswer } from "./AddressAnswer"
import { useAddressSearch } from "./useAddressSearch"

const FILTERS: readonly SearchFilter[] = ["address", "stops", "routes"]

const PLACEHOLDERS: Record<SearchFilter, string> = {
  address: "Address or place",
  stops: "Stop number or name",
  routes: "Route number or name",
}
const LABELS: Record<SearchFilter, string> = {
  address: "Find an address",
  stops: "Find a stop by number or name",
  routes: "Find a route by number or name",
}

/** The search that covers the map. Unlike other searches it does addresses. */
export function SearchOverlay({
  tabBarOverlap,
  onClose,
  onSelectStop,
  onSelectRoute,
  onSelectAddress,
}: {
  tabBarOverlap: number
  onClose: () => void
  onSelectStop: (stop: Stop) => void
  onSelectRoute: (route: RouteSummary) => void
  onSelectAddress: (coords: Coords) => void
}) {
  const { palette } = useTheme()
  const insets = useSafeAreaInsets()
  const [query, setQuery] = useState("")
  const [filter, setFilter] = useState<SearchFilter>("address")
  const search = useSearch(query, filter)
  const address = useAddressSearch(query)

  return (
    <View
      style={[
        styles.overlay,
        { backgroundColor: palette.background, paddingTop: insets.top },
      ]}
    >
      <View style={styles.top}>
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder={PLACEHOLDERS[filter]}
          placeholderTextColor={palette.muted}
          accessibilityLabel={LABELS[filter]}
          style={[
            styles.field,
            { color: palette.text, borderColor: palette.border },
          ]}
          autoFocus
          autoCorrect={false}
          autoCapitalize="none"
          clearButtonMode="while-editing"
          inputMode="search"
          returnKeyType="search"
          onSubmitEditing={() => {
            if (filter === "address") void address.lookUp()
          }}
        />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Close search"
          onPress={onClose}
          hitSlop={8}
        >
          <Text style={[styles.cancel, { color: palette.text }]}>Cancel</Text>
        </Pressable>
      </View>
      <FilterChips filters={FILTERS} selected={filter} onSelect={setFilter} />
      <ResultList
        query={query}
        filter={filter}
        filters={FILTERS}
        search={search}
        onSelectStop={onSelectStop}
        onSelectRoute={onSelectRoute}
        onSwitchFilter={next => {
          setFilter(next)
          // The suggestion already said that it would search.
          if (next === "address") void address.lookUp()
        }}
        header={
          filter !== "address" || address.result === null ? null : (
            <AddressAnswer
              result={address.result}
              onAccept={onSelectAddress}
              onDismiss={address.dismiss}
            />
          )
        }
      />
      <View style={{ paddingBottom: tabBarOverlap }}>
        <Attribution />
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  overlay: { ...StyleSheet.absoluteFill },
  top: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  field: {
    flex: 1,
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 10,
    fontSize: 16,
  },
  cancel: { fontSize: 16 },
})
