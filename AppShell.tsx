import { Suspense, type ReactNode } from "react"
import { ActivityIndicator, StyleSheet, Text, View } from "react-native"
import { StatusBar } from "expo-status-bar"
import {
  SafeAreaProvider,
  initialWindowMetrics,
} from "react-native-safe-area-context"
import { GestureHandlerRootView } from "react-native-gesture-handler"
import { ErrorBoundary } from "@/components/ErrorBoundary"
import { GtfsProvider } from "@/data/gtfs/GtfsProvider"
import { apiKeyStorage } from "@/data/storage/apiKey"
import { themeStorage } from "@/data/storage/preferences"
import { TheBusProvider } from "@/data/thebus"
import { KeyGate } from "@/features/apiKey/KeyGate"
import { DISCLAIMER } from "@/lib/legal"
import { ThemeProvider, useTheme } from "@/lib/theme"

/** `style="auto"` follows the phone, but the app has its own dark setting. */
function ThemedStatusBar() {
  const { scheme } = useTheme()
  return <StatusBar style={scheme === "dark" ? "light" : "dark"} />
}

function OpeningStopData() {
  const { palette } = useTheme()
  return (
    <View style={[styles.center, { backgroundColor: palette.background }]}>
      <ActivityIndicator />
      <Text style={[styles.waitingText, { color: palette.muted }]}>
        Opening stop data…
      </Text>
    </View>
  )
}

function StopDataUnavailable() {
  return (
    <Problem title="Stop data unavailable">
      The stop information bundled with this app could not be opened, so there
      is nothing to search or list. Reinstalling the app is the usual fix.
    </Problem>
  )
}

function Unexpected() {
  return (
    <Problem title="Something went wrong">
      The app ran into a problem it did not expect and could not finish drawing
      this screen. Your saved key, favorites and stop data are untouched —
      closing the app and opening it again is the thing to try.
    </Problem>
  )
}

function Problem({ title, children }: { title: string; children: ReactNode }) {
  const { palette } = useTheme()
  return (
    <View style={[styles.center, { backgroundColor: palette.background }]}>
      <Text style={[styles.title, { color: palette.text }]}>{title}</Text>
      <Text style={[styles.body, { color: palette.muted }]}>{children}</Text>
      <Text style={[styles.legal, { color: palette.muted }]}>{DISCLAIMER}</Text>
    </View>
  )
}

/**
 * Everything the screens need around them. It takes the navigator as children,
 * so tests can render it without one.
 *
 * Each error boundary decides which problem gets reported, so only a database
 * that won't open may say to reinstall the app.
 */
export function AppShell({ children }: { children: ReactNode }) {
  return (
    <GestureHandlerRootView style={styles.root}>
      {/* Without this, every safe area inset is silently zero on a phone. */}
      <SafeAreaProvider initialMetrics={initialWindowMetrics}>
        <ThemeProvider storage={themeStorage}>
          <TheBusProvider storage={apiKeyStorage}>
            <ErrorBoundary fallback={<Unexpected />}>
              <KeyGate>
                <Suspense fallback={<OpeningStopData />}>
                  <ErrorBoundary fallback={<StopDataUnavailable />}>
                    <GtfsProvider loading={<OpeningStopData />}>
                      <ErrorBoundary fallback={<Unexpected />}>
                        {children}
                      </ErrorBoundary>
                    </GtfsProvider>
                  </ErrorBoundary>
                </Suspense>
              </KeyGate>
              <ThemedStatusBar />
            </ErrorBoundary>
          </TheBusProvider>
        </ThemeProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  )
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
    gap: 12,
  },
  waitingText: { fontSize: 14 },
  title: { fontSize: 20, fontWeight: "600", textAlign: "center" },
  body: { fontSize: 15, lineHeight: 21, textAlign: "center", maxWidth: 320 },
  legal: { fontSize: 11, lineHeight: 15, textAlign: "center", marginTop: 12 },
})
