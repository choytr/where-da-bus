import { Pressable, StyleSheet, Text, View } from "react-native"
import { stopCode } from "@/data/gtfs/names"
import type { Stop } from "@/data/gtfs/types"
import { useTheme } from "@/lib/theme"
import { useRowMenu, type RowAction } from "@/lib/useRowMenu"

/** A stop on a route, with its place in the order the bus serves them. */
export function OrderedStopRow({
  stop,
  position,
  accessibilityLabel,
  onPress,
  menu,
}: {
  stop: Stop
  position: number
  accessibilityLabel: string
  onPress: () => void
  menu: readonly RowAction[]
}) {
  const { palette } = useTheme()
  const menuProps = useRowMenu(menu)
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      {...menuProps}
      style={[styles.row, { borderBottomColor: palette.border }]}
    >
      <Text style={[styles.position, { color: palette.muted }]}>
        {position}
      </Text>
      <View style={styles.main}>
        <Text style={[styles.name, { color: palette.text }]}>
          {stop.stop_name}
        </Text>
        <Text style={[styles.code, { color: palette.muted }]}>
          Stop {stopCode(stop)}
        </Text>
      </View>
    </Pressable>
  )
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  position: {
    width: 26,
    fontSize: 13,
    textAlign: "right",
    fontVariant: ["tabular-nums"],
  },
  main: { flex: 1 },
  name: { fontSize: 15, fontWeight: "600" },
  code: { fontSize: 12, marginTop: 2, fontVariant: ["tabular-nums"] },
})
