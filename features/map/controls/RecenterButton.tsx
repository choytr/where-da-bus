import { useState } from "react"
import { ActivityIndicator, Pressable, StyleSheet, Text } from "react-native"
import { useTheme } from "@/lib/theme"
import { BUTTON_SIZE, EDGE } from "./positions"

/** The ⌖ button. Spins until `onPress` is done. */
export function RecenterButton({
  top,
  label,
  onPress,
}: {
  top: number
  label: string
  onPress: () => Promise<void>
}) {
  const { palette } = useTheme()
  const [busy, setBusy] = useState(false)

  const press = async () => {
    setBusy(true)
    await onPress()
    setBusy(false)
  }

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ busy }}
      onPress={() => void press()}
      style={[
        styles.button,
        {
          top,
          backgroundColor: palette.background,
          borderColor: palette.border,
        },
      ]}
    >
      {busy ? (
        <ActivityIndicator />
      ) : (
        <Text style={[styles.glyph, { color: palette.text }]}>⌖</Text>
      )}
    </Pressable>
  )
}

const styles = StyleSheet.create({
  button: {
    position: "absolute",
    right: EDGE,
    width: BUTTON_SIZE,
    height: BUTTON_SIZE,
    borderRadius: BUTTON_SIZE / 2,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: "center",
    justifyContent: "center",
  },
  glyph: { fontSize: 22, lineHeight: 26 },
})
