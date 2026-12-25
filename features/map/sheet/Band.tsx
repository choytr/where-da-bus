import type { ReactNode } from "react"
import { StyleSheet, View } from "react-native"
import { useTheme } from "@/lib/theme"
import { BAND_HEIGHT } from "./detents"

/** The top of the sheet. The same height for all its contents. */
export function Band({ children }: { children: ReactNode }) {
  const { palette } = useTheme()
  return (
    <View
      testID="sheet-band"
      style={[styles.band, { borderBottomColor: palette.border }]}
    >
      {children}
    </View>
  )
}

const styles = StyleSheet.create({
  band: {
    height: BAND_HEIGHT,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
    paddingHorizontal: 16,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
})

export const headingStyle = { fontSize: 17, fontWeight: "700" } as const
