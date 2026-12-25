import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native"
import type { Coords } from "@/lib/distance"
import { useTheme } from "@/lib/theme"
import type { AddressResult } from "./findAddress"

const NOTICES = {
  offIsland: "That address is real, but it is not on Oahu.",
  none: "No address matched that.",
  failed: "Could not look up that address.",
} as const

/** Asks whether it's the right address before the map goes there. */
export function AddressAnswer({
  result,
  onAccept,
  onDismiss,
}: {
  result: AddressResult | "looking"
  onAccept: (coords: Coords) => void
  onDismiss: () => void
}) {
  const { palette } = useTheme()
  if (result === "looking") {
    return (
      <View style={styles.looking}>
        <ActivityIndicator />
        <Text style={[styles.notice, { color: palette.muted }]}>
          Looking up that address…
        </Text>
      </View>
    )
  }
  if (result.kind !== "found") {
    const color = result.kind === "failed" ? palette.warning : palette.muted
    return (
      <Text style={[styles.notice, { color }]}>{NOTICES[result.kind]}</Text>
    )
  }

  const { label, coords } = result
  return (
    <View style={[styles.question, { borderColor: palette.border }]}>
      <Text style={[styles.questionText, { color: palette.text }]}>
        Did you mean {label}?
      </Text>
      <View style={styles.answers}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Go to ${label}`}
          onPress={() => onAccept(coords)}
          style={[styles.go, { backgroundColor: palette.chip }]}
        >
          <Text style={[styles.goText, { color: palette.text }]}>Go</Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Not that address"
          onPress={onDismiss}
          style={styles.cancel}
        >
          <Text style={[styles.cancelText, { color: palette.muted }]}>
            Cancel
          </Text>
        </Pressable>
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  looking: { flexDirection: "row", alignItems: "center", paddingLeft: 16 },
  notice: { paddingHorizontal: 16, paddingVertical: 12, fontSize: 14 },
  question: {
    marginHorizontal: 16,
    marginBottom: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 10,
    gap: 12,
  },
  questionText: { fontSize: 15, lineHeight: 20 },
  answers: { flexDirection: "row", alignItems: "center", gap: 8 },
  go: { paddingHorizontal: 20, paddingVertical: 8, borderRadius: 8 },
  goText: { fontSize: 15, fontWeight: "600" },
  cancel: { paddingHorizontal: 12, paddingVertical: 8 },
  cancelText: { fontSize: 15 },
})
