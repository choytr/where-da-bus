import type { ReactNode } from "react"
import { ActivityIndicator, StyleSheet, Text, View } from "react-native"
import { useTheme } from "@/lib/theme"
import { RetryButton } from "./RetryButton"

/** Takes the place of a whole screen while it loads. */
export function LoadingScreen({ text }: { text: string }) {
  const { palette } = useTheme()
  return (
    <Center>
      <ActivityIndicator />
      <Text style={[styles.loading, { color: palette.muted }]}>{text}</Text>
    </Center>
  )
}

/** Takes the place of a whole screen that has nothing else to show. */
export function FailedScreen({
  text,
  onRetry,
}: {
  text: string
  onRetry: () => void
}) {
  const { palette } = useTheme()
  return (
    <Center>
      <Text style={[styles.failed, { color: palette.text }]}>{text}</Text>
      <RetryButton onPress={onRetry} />
    </Center>
  )
}

function Center({ children }: { children: ReactNode }) {
  const { palette } = useTheme()
  return (
    <View style={[styles.center, { backgroundColor: palette.background }]}>
      {children}
    </View>
  )
}

const styles = StyleSheet.create({
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
    gap: 12,
  },
  loading: { fontSize: 14 },
  failed: {
    fontSize: 16,
    fontWeight: "600",
    textAlign: "center",
    maxWidth: 320,
    marginBottom: 8,
  },
})
