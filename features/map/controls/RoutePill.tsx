import { Pressable, StyleSheet, Text, View } from "react-native"
import { useTheme } from "@/lib/theme"
import { pill } from "./pill"
import { EDGE } from "./positions"

/** Names the route on the map, and is the quick way to stop showing it. */
export function RoutePill({
  title,
  top,
  onClose,
}: {
  title: string
  top: number
  onClose: () => void
}) {
  const { palette } = useTheme()
  return (
    <View
      testID="route-pill"
      style={[styles.row, { top }]}
      pointerEvents="box-none"
    >
      <View
        style={[
          pill.box,
          styles.pill,
          { backgroundColor: palette.background, borderColor: palette.border },
        ]}
      >
        <View style={[styles.line, { backgroundColor: palette.route }]} />
        <Text style={[pill.text, { color: palette.text }]} numberOfLines={1}>
          {title}
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Stop showing this route"
          onPress={onClose}
          hitSlop={10}
        >
          <Text style={[styles.close, { color: palette.muted }]}>✕</Text>
        </Pressable>
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  row: { position: "absolute", left: EDGE, right: EDGE, alignItems: "center" },
  pill: { opacity: 0.95 },
  line: { width: 14, height: 3, borderRadius: 2 },
  close: { fontSize: 15 },
})
