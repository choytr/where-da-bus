import { Stack } from "expo-router"
import { AppShell } from "@/AppShell"
import { useTheme } from "@/lib/theme"

/** Two screens open over the tabs: the arrivals at a stop, and a route. */
function ThemedStack() {
  const { palette } = useTheme()
  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: palette.background },
        headerTintColor: palette.text,
        headerTitleStyle: { color: palette.text },
        // Otherwise it flashes white while a dark screen slides in.
        contentStyle: { backgroundColor: palette.background },
        // Otherwise it says "(tabs)", the title of the screen before.
        headerBackButtonDisplayMode: "minimal",
      }}
    >
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
    </Stack>
  )
}

export default function RootLayout() {
  return (
    <AppShell>
      <ThemedStack />
    </AppShell>
  )
}
