import { useState, type ReactNode } from "react"
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native"
import { SafeAreaView } from "react-native-safe-area-context"
import { Footnote, Group } from "@/components/SettingsGroup"
import { useTheBus } from "@/data/thebus"
import { DISCLAIMER } from "@/lib/legal"
import { useTheme } from "@/lib/theme"
import { KeyInput, RegistrationLink, RevealButton } from "./KeyInput"

function Onboarding() {
  const { palette } = useTheme()
  const { setKey } = useTheBus()
  const [entered, setEntered] = useState("")
  const [failed, setFailed] = useState(false)
  const [revealed, setRevealed] = useState(false)
  const key = entered.trim()

  const save = async () => {
    if (key === "") return
    setFailed(false)
    try {
      await setKey(key)
    } catch {
      setFailed(true)
    }
  }

  return (
    <SafeAreaView
      style={[styles.fill, { backgroundColor: palette.background }]}
    >
      <ScrollView
        contentContainerStyle={styles.content}
        // Or the first tap only closes the keyboard.
        keyboardShouldPersistTaps="handled"
      >
        <Text style={[styles.title, { color: palette.text }]}>
          Add your API key
        </Text>
        <Text style={[styles.body, { color: palette.text }]}>
          Live arrival times come from the island’s transit API, which asks each
          app to identify itself with its own key. Registering is free and takes
          an email address.
        </Text>

        <Group title="REGISTER">
          <RegistrationLink style={styles.link} />
        </Group>

        <Group title="YOUR KEY">
          <View style={styles.key}>
            <KeyInput
              accessibilityLabel="API key"
              placeholder="Paste your key here"
              value={entered}
              onChangeText={text => {
                setEntered(text)
                setFailed(false)
              }}
              onSubmit={() => void save()}
              revealed={revealed}
              style={styles.fill}
            />
            <RevealButton
              revealed={revealed}
              onToggle={() => setRevealed(!revealed)}
            />
          </View>
        </Group>
        <Footnote>
          The key is stored on this device and is sent only to the transit API.
        </Footnote>
        {failed ? (
          <Text style={[styles.failed, { color: palette.warning }]}>
            That key could not be saved on this device. Please try again.
          </Text>
        ) : null}

        <Pressable
          accessibilityRole="button"
          accessibilityState={{ disabled: key === "" }}
          disabled={key === ""}
          onPress={() => void save()}
          style={[
            styles.button,
            { backgroundColor: palette.section, borderColor: palette.border },
            key === "" && styles.disabled,
          ]}
        >
          <Text style={[styles.buttonText, { color: palette.text }]}>
            Continue
          </Text>
        </Pressable>
        <Footnote>
          Keys are deleted by the transit service after six months without use.
          If arrivals stop loading, register again and replace the key in
          Settings.
        </Footnote>
        <Text style={[styles.legal, { color: palette.muted }]}>
          {DISCLAIMER}
        </Text>
      </ScrollView>
    </SafeAreaView>
  )
}

/** Asks for an API key before showing the app, because nothing works without. */
export function KeyGate({ children }: { children: ReactNode }) {
  const { key, loading } = useTheBus()
  // Not even a spinner: it would flash on every launch.
  if (loading) return null
  return key === null ? <Onboarding /> : children
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  content: { padding: 16, paddingBottom: 32, gap: 8 },
  title: { fontSize: 28, fontWeight: "700", marginTop: 4, marginBottom: 4 },
  body: { fontSize: 15, lineHeight: 21 },
  link: { fontSize: 15, padding: 14 },
  key: { flexDirection: "row", alignItems: "center" },
  failed: { fontSize: 13, lineHeight: 18, marginLeft: 4 },
  button: {
    borderRadius: 10,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: "center",
    justifyContent: "center",
    minHeight: 48,
    marginTop: 8,
  },
  disabled: { opacity: 0.5 },
  buttonText: { fontSize: 16, fontWeight: "600" },
  legal: { fontSize: 11, lineHeight: 15, marginTop: 16 },
})
