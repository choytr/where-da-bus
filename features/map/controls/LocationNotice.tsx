import { StyleSheet, Text, View } from "react-native"
import { useTheme } from "@/lib/theme"
import type { LocationStatus } from "@/lib/useLocation"
import { EDGE } from "./positions"

/** What to tell the rider about their location, or null if all is well. */
export function locationNotice(status: LocationStatus): string | null {
  switch (status) {
    case "denied":
      return "Location is off for this app. Tap ⌖ to turn it on in Settings."
    case "error":
      return "Could not get your location. Tap ⌖ to try again."
    default:
      return null
  }
}

export function LocationNotice({ text, top }: { text: string; top: number }) {
  const { palette } = useTheme()
  return (
    <View style={[styles.box, { top, backgroundColor: palette.background }]}>
      <Text style={[styles.text, { color: palette.text }]}>{text}</Text>
    </View>
  )
}

const styles = StyleSheet.create({
  box: {
    position: "absolute",
    left: EDGE,
    right: EDGE,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    opacity: 0.95,
  },
  text: { fontSize: 13, lineHeight: 18 },
})
