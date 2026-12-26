import { Pressable, StyleSheet, Text } from "react-native"
import { useTheme } from "@/lib/theme"
import { EDGE, SEARCH_BAR_HEIGHT } from "./positions"

const TEXT = "Search stops, routes, addresses"

/** Looks like a text field, but only opens the search. */
export function SearchBar({
  top,
  onPress,
}: {
  top: number
  onPress: () => void
}) {
  const { palette } = useTheme()
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={TEXT}
      onPress={onPress}
      style={[
        styles.bar,
        {
          top,
          backgroundColor: palette.background,
          borderColor: palette.border,
        },
      ]}
    >
      <Text style={[styles.glyph, { color: palette.muted }]}>⌕</Text>
      <Text style={[styles.text, { color: palette.muted }]}>{TEXT}</Text>
    </Pressable>
  )
}

const styles = StyleSheet.create({
  bar: {
    position: "absolute",
    left: EDGE,
    right: EDGE,
    height: SEARCH_BAR_HEIGHT,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 14,
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
    opacity: 0.95,
  },
  glyph: { fontSize: 17 },
  text: { fontSize: 16 },
})
