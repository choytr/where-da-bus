import { Pressable, ScrollView, StyleSheet, Text } from "react-native"
import { SafeAreaView } from "react-native-safe-area-context"
import { Footnote, Group, useDivider } from "@/components/SettingsGroup"
import { ATTRIBUTION, DISCLAIMER } from "@/lib/legal"
import { THEME_PREFERENCES, useTheme, type ThemePreference } from "@/lib/theme"
import { ApiKeySection } from "./ApiKeySection"
import { StopDataSection } from "./StopDataSection"

const APPEARANCES: Record<ThemePreference, string> = {
  light: "Light",
  dark: "Dark",
  automatic: "Automatic",
}

function AppearanceSection() {
  const { palette, preference, setPreference } = useTheme()
  const divider = useDivider()
  return (
    <>
      <Group title="APPEARANCE">
        {THEME_PREFERENCES.map((option, index) => (
          <Pressable
            key={option}
            accessibilityRole="radio"
            accessibilityState={{ selected: preference === option }}
            accessibilityLabel={APPEARANCES[option]}
            onPress={() => setPreference(option)}
            style={[styles.option, index > 0 && divider]}
          >
            <Text style={[styles.optionText, { color: palette.text }]}>
              {APPEARANCES[option]}
            </Text>
            {preference === option ? (
              <Text style={[styles.check, { color: palette.text }]}>✓</Text>
            ) : null}
          </Pressable>
        ))}
      </Group>
      <Footnote>Automatic follows your phone’s appearance.</Footnote>
    </>
  )
}

export function SettingsScreen() {
  const { palette } = useTheme()
  return (
    <SafeAreaView
      style={[styles.fill, { backgroundColor: palette.background }]}
      edges={["top"]}
    >
      <ScrollView
        contentContainerStyle={styles.content}
        // Or the first tap only closes the keyboard.
        keyboardShouldPersistTaps="handled"
      >
        <Text style={[styles.title, { color: palette.text }]}>Settings</Text>
        <AppearanceSection />
        <ApiKeySection />
        <StopDataSection />
        <Group title="ABOUT">
          <Text style={[styles.about, { color: palette.text }]}>
            {DISCLAIMER}
          </Text>
          <Text style={[styles.attribution, { color: palette.muted }]}>
            {ATTRIBUTION}
          </Text>
        </Group>
      </ScrollView>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  content: { padding: 16, paddingBottom: 32, gap: 8 },
  title: { fontSize: 28, fontWeight: "700", marginTop: 4, marginBottom: 8 },
  option: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    padding: 14,
    minHeight: 48,
  },
  optionText: { fontSize: 16 },
  check: { fontSize: 16, fontWeight: "700" },
  about: { fontSize: 14, lineHeight: 20, padding: 14 },
  attribution: {
    fontSize: 11,
    lineHeight: 15,
    paddingHorizontal: 14,
    paddingBottom: 14,
  },
})
