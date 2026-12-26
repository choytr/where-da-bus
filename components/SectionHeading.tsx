import { StyleSheet, Text } from "react-native"
import { useTheme } from "@/lib/theme"

/** The heading of a section in a list, like a direction of travel. */
export function SectionHeading({ title }: { title: string }) {
  const { palette } = useTheme()
  return (
    <Text
      style={[
        styles.heading,
        { color: palette.muted, backgroundColor: palette.section },
      ]}
    >
      {title}
    </Text>
  )
}

const styles = StyleSheet.create({
  heading: {
    fontSize: 12,
    fontWeight: "700",
    textTransform: "uppercase",
    letterSpacing: 0.5,
    paddingHorizontal: 16,
    paddingVertical: 6,
    marginTop: 8,
  },
})
