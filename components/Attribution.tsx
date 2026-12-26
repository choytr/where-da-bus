import { StyleSheet, Text, View } from "react-native"
import { ATTRIBUTION } from "@/lib/legal"
import { useTheme } from "@/lib/theme"

/** Space to leave at the end of a list that scrolls above the attribution. */
export const ATTRIBUTION_GAP = 8

/** The credit line that has to be on every screen that shows TheBus's data. */
export function Attribution() {
  const { palette } = useTheme()
  return (
    <View style={styles.block}>
      <Text style={[styles.text, { color: palette.muted }]}>{ATTRIBUTION}</Text>
    </View>
  )
}

const styles = StyleSheet.create({
  block: { paddingHorizontal: 16, paddingTop: 16, paddingBottom: 4 },
  text: { fontSize: 11, lineHeight: 15 },
})
