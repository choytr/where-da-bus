import {
  Linking,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  type StyleProp,
  type TextInputProps,
  type TextStyle,
} from "react-native"
import { useTheme } from "@/lib/theme"

const REGISTRATION_URL = "https://api.thebus.org/NewAccount/"

type KeyInputProps = Pick<
  TextInputProps,
  "accessibilityLabel" | "placeholder"
> & {
  value: string
  onChangeText: (text: string) => void
  onSubmit: () => void
  revealed: boolean
  style?: StyleProp<TextStyle>
}

/** A field for an API key, hidden and without any typing help. */
export function KeyInput({
  onSubmit,
  revealed,
  style,
  ...props
}: KeyInputProps) {
  const { palette } = useTheme()
  return (
    <TextInput
      {...props}
      placeholderTextColor={palette.muted}
      secureTextEntry={!revealed}
      autoCapitalize="none"
      autoCorrect={false}
      autoComplete="off"
      // Or iOS offers to fill in a saved password.
      textContentType="none"
      spellCheck={false}
      onSubmitEditing={onSubmit}
      returnKeyType="done"
      style={[styles.input, { color: palette.text }, style]}
    />
  )
}

export function RevealButton({
  revealed,
  onToggle,
}: {
  revealed: boolean
  onToggle: () => void
}) {
  const { palette } = useTheme()
  const verb = revealed ? "Hide" : "Show"
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${verb} key`}
      onPress={onToggle}
      style={styles.reveal}
    >
      <Text style={[styles.revealText, { color: palette.text }]}>{verb}</Text>
    </Pressable>
  )
}

/** Opens the page where a rider gets a key. */
export function RegistrationLink({ style }: { style: StyleProp<TextStyle> }) {
  const { palette } = useTheme()
  return (
    <Pressable
      accessibilityRole="link"
      onPress={() => void Linking.openURL(REGISTRATION_URL).catch(() => {})}
    >
      <Text style={[style, { color: palette.text }]}>{REGISTRATION_URL}</Text>
    </Pressable>
  )
}

const styles = StyleSheet.create({
  input: { fontSize: 16, padding: 14, minHeight: 48 },
  reveal: {
    paddingHorizontal: 14,
    paddingVertical: 14,
    minHeight: 48,
    justifyContent: "center",
  },
  revealText: { fontSize: 15, fontWeight: "600" },
})
