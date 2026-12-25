import { useState } from "react"
import { Alert, StyleSheet, Text, View } from "react-native"
import {
  ActionRow,
  Footnote,
  Group,
  footnoteStyle,
  useDivider,
} from "@/components/SettingsGroup"
import { useTheBus } from "@/data/thebus"
import {
  KeyInput,
  RegistrationLink,
  RevealButton,
} from "@/features/apiKey/KeyInput"
import { useTheme } from "@/lib/theme"

/** Shows, replaces and removes the rider's API key. */
export function ApiKeySection() {
  const { palette } = useTheme()
  const divider = useDivider()
  const { key, setKey, clearKey } = useTheBus()
  const [revealed, setRevealed] = useState(false)
  const [entered, setEntered] = useState("")
  const [problem, setProblem] = useState<string | null>(null)
  const replacement = entered.trim()

  const save = async () => {
    if (replacement === "") return
    setProblem(null)
    try {
      await setKey(replacement)
      setEntered("")
      setRevealed(false)
    } catch {
      setProblem(
        "That key could not be saved on this device. Please try again.",
      )
    }
  }

  const remove = async () => {
    setProblem(null)
    try {
      await clearKey()
    } catch {
      setProblem("The key could not be removed. Please try again.")
    }
  }

  const confirmRemove = () =>
    Alert.alert(
      "Remove your API key?",
      "The app cannot show arrivals without a key, and you will be asked for one again.",
      [
        { text: "Cancel", style: "cancel" },
        { text: "Remove", style: "destructive", onPress: () => void remove() },
      ],
    )

  return (
    <>
      <Group title="API KEY">
        <View style={styles.key}>
          <Text
            style={[styles.keyText, { color: palette.text }]}
            selectable={revealed}
          >
            {key === null || revealed
              ? key
              : `${"•".repeat(12)}${key.slice(-4)}`}
          </Text>
          <RevealButton
            revealed={revealed}
            onToggle={() => setRevealed(!revealed)}
          />
        </View>
        <View style={divider}>
          <KeyInput
            accessibilityLabel="Replacement API key"
            placeholder="Paste a new key to replace it"
            value={entered}
            onChangeText={text => {
              setEntered(text)
              setProblem(null)
            }}
            onSubmit={() => void save()}
            revealed={revealed}
          />
        </View>
        <ActionRow
          label="Save key"
          disabled={replacement === ""}
          onPress={() => void save()}
        />
        <ActionRow label="Remove key" destructive onPress={confirmRemove} />
      </Group>
      {problem === null ? null : <Footnote warning>{problem}</Footnote>}
      <Footnote>
        Keys are deleted by the transit service after six months without use. If
        arrivals stop loading, register again and paste the new key here.
      </Footnote>
      <RegistrationLink style={footnoteStyle} />
    </>
  )
}

const styles = StyleSheet.create({
  key: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingLeft: 14,
    minHeight: 48,
  },
  keyText: { fontSize: 15, fontVariant: ["tabular-nums"], flexShrink: 1 },
})
