import { Pressable, StyleSheet, Text, View } from "react-native"
import { BottomSheetFlatList } from "@gorhom/bottom-sheet"
import { ATTRIBUTION_GAP } from "@/components/Attribution"
import { OrderedStopRow } from "@/components/OrderedStopRow"
import { directionTitle, routeTitle } from "@/data/gtfs/names"
import type { Stop } from "@/data/gtfs/types"
import { toggleFavorite, useFavorites } from "@/features/favorites/useFavorites"
import { openStop } from "@/features/navigation"
import { showRowMenu } from "@/lib/rowMenu"
import { useTheme } from "@/lib/theme"
import type { RouteLayer } from "../route/useRouteLayer"
import { Band, headingStyle } from "./Band"

const NOTICES = {
  idle: "",
  loading: "Loading route…",
  ready: "No stops are recorded for this direction.",
  failed: "Something went wrong reading the route list on this device.",
} as const

/** The stops of the route on the map, in order, and how its buses are doing. */
export function RouteStops({
  layer,
  onSelect,
  onFlip,
  onLeave,
}: {
  layer: RouteLayer
  onSelect: (stop: Stop) => void
  onFlip: () => void
  onLeave: () => void
}) {
  const { palette, scheme } = useTheme()
  const { ids: starredIds } = useFavorites()

  const openMenu = (stop: Stop) => {
    const starred = starredIds.includes(stop.stop_id)
    showRowMenu(
      [
        { label: "Open arrivals", run: () => openStop(stop) },
        {
          label: starred ? "Remove from favorites" : "Add to favorites",
          run: () => toggleFavorite(stop.stop_id),
        },
      ],
      scheme,
    )
  }

  return (
    <>
      <RouteBand layer={layer} onFlip={onFlip} onLeave={onLeave} />
      <BottomSheetFlatList
        testID="route-stops"
        style={styles.list}
        contentContainerStyle={styles.content}
        data={layer.stops}
        // A loop serves the same stop twice.
        keyExtractor={(stop, index) => `${stop.stop_id}-${index}`}
        renderItem={({ item, index }) => (
          <OrderedStopRow
            stop={item}
            position={index + 1}
            accessibilityLabel={`Stop ${index + 1}, ${item.stop_name}`}
            onPress={() => onSelect(item)}
            onLongPress={() => openMenu(item)}
          />
        )}
        ListEmptyComponent={
          <Text
            style={[
              styles.notice,
              {
                color:
                  layer.status === "failed" ? palette.warning : palette.muted,
              },
            ]}
          >
            {NOTICES[layer.status]}
          </Text>
        }
      />
    </>
  )
}

function RouteBand({
  layer: { status, route, direction, canFlip, busStatus },
  onFlip,
  onLeave,
}: {
  layer: RouteLayer
  onFlip: () => void
  onLeave: () => void
}) {
  const { palette } = useTheme()
  return (
    <Band>
      <View style={styles.titles}>
        <Text
          accessibilityRole="header"
          numberOfLines={1}
          style={[headingStyle, { color: palette.text }]}
        >
          {route === null ? "Route" : routeTitle(route)}
        </Text>
        {status === "failed" ? null : (
          <View style={styles.meta}>
            {direction === null ? null : (
              // Cut off first, because the list below shows it too.
              <Text
                numberOfLines={1}
                style={[
                  styles.metaText,
                  styles.shrink,
                  { color: palette.muted },
                ]}
              >
                {directionTitle(direction)}
              </Text>
            )}
            <Text
              testID="bus-status"
              numberOfLines={1}
              style={[
                styles.metaText,
                { color: busStatus.failed ? palette.warning : palette.muted },
              ]}
            >
              {direction === null ? "" : " · "}
              {busStatus.text}
            </Text>
          </View>
        )}
      </View>
      {canFlip ? (
        <RoundButton
          glyph="⇄"
          label="Show the other direction"
          onPress={onFlip}
        />
      ) : null}
      <RoundButton
        glyph="✕"
        label="Stop showing this route"
        onPress={onLeave}
      />
    </Band>
  )
}

function RoundButton({
  glyph,
  label,
  onPress,
}: {
  glyph: string
  label: string
  onPress: () => void
}) {
  const { palette } = useTheme()
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      hitSlop={4}
      style={[styles.button, { borderColor: palette.border }]}
    >
      <Text style={[styles.glyph, { color: palette.text }]}>{glyph}</Text>
    </Pressable>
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
  titles: { flex: 1 },
  meta: { flexDirection: "row", alignItems: "baseline" },
  metaText: { fontSize: 12, marginTop: 1 },
  shrink: { flexShrink: 1 },
  button: {
    width: 30,
    height: 30,
    borderRadius: 15,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: "center",
    justifyContent: "center",
  },
  glyph: { fontSize: 15, lineHeight: 18 },
})
