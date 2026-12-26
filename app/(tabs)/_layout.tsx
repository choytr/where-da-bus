import { Tabs } from "expo-router"
import type { BottomTabNavigationOptions } from "expo-router/js-tabs"
import Ionicons from "@expo/vector-icons/Ionicons"
import { useTheme } from "@/lib/theme"

/** Icons, because iOS draws a character like ⚙ as an emoji. */
const ICONS = { index: "map", stops: "list", settings: "settings" } as const

function tabIcon(
  name: keyof typeof ICONS,
): BottomTabNavigationOptions["tabBarIcon"] {
  return function TabIcon({ color, size, focused }) {
    return (
      <Ionicons
        name={focused ? ICONS[name] : `${ICONS[name]}-outline`}
        size={size}
        color={typeof color === "string" ? color : undefined}
      />
    )
  }
}

export default function TabsLayout() {
  const { palette } = useTheme()

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: palette.text,
        tabBarInactiveTintColor: palette.muted,
        tabBarStyle: {
          backgroundColor: palette.background,
          borderTopColor: palette.border,
        },
        sceneStyle: { backgroundColor: palette.background },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{ title: "Map", tabBarIcon: tabIcon("index") }}
      />
      <Tabs.Screen
        name="stops"
        options={{ title: "Stops", tabBarIcon: tabIcon("stops") }}
      />
      <Tabs.Screen
        name="settings"
        options={{ title: "Settings", tabBarIcon: tabIcon("settings") }}
      />
    </Tabs>
  )
}
