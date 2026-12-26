import { Pressable, StyleSheet, Text } from "react-native"
import { useTheme } from "@/lib/theme"
import { pill } from "./pill"

export function SearchAreaButton({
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
      onPress={onPress}
      style={[
        pill.box,
        styles.button,
        {
          top,
          backgroundColor: palette.background,
          borderColor: palette.border,
        },
      ]}
    >
      <Text style={[pill.text, { color: palette.text }]}>Search this area</Text>
    </Pressable>
  )
}

const styles = StyleSheet.create({
  button: { position: "absolute", alignSelf: "center" },
})
