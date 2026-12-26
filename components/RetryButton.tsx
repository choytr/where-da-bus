import { Pressable, StyleSheet, Text } from "react-native"
import { useTheme } from "@/lib/theme"

export function RetryButton({ onPress }: { onPress: () => void }) {
  const { palette } = useTheme()
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      hitSlop={8}
      style={[styles.button, { borderColor: palette.border }]}
    >
      <Text style={[styles.text, { color: palette.text }]}>Try again</Text>
    </Pressable>
  )
}

const styles = StyleSheet.create({
  button: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 1,
  },
  text: { fontSize: 15, fontWeight: "600" },
})
