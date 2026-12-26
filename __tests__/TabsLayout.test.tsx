import type { ReactNode } from "react"
import { render, screen } from "@testing-library/react-native"
import TabsLayout from "@/app/(tabs)/_layout"
import { TestTheme } from "@/testing/theme"

// Tests of route files are here, because every file in app/ becomes a route.

type TabOptions = {
  title: string
  tabBarIcon: (props: {
    color: string
    size: number
    focused: boolean
  }) => ReactNode
}

jest.mock("expo-router", () => {
  const { Text, View } =
    jest.requireActual<typeof import("react-native")>("react-native")
  const Tabs = ({ children }: { children: ReactNode }) => (
    <View>{children}</View>
  )
  Tabs.Screen = ({ options }: { options: TabOptions }) => (
    <View>
      <Text>{options.title}</Text>
      {options.tabBarIcon({ color: "#000000", size: 24, focused: false })}
      {options.tabBarIcon({ color: "#000000", size: 24, focused: true })}
    </View>
  )
  return { Tabs }
})
// The real icons load a font.
jest.mock("@expo/vector-icons/Ionicons", () => {
  const { Text } =
    jest.requireActual<typeof import("react-native")>("react-native")
  return ({ name }: { name: string }) => <Text>{name}</Text>
})

it.each([
  ["Map", "map"],
  ["Stops", "list"],
  ["Settings", "settings"],
])("has a tab for %s, with an icon", async (title, icon) => {
  await render(<TabsLayout />, { wrapper: TestTheme })
  screen.getByText(title)
  screen.getByText(`${icon}-outline`)
  screen.getByText(icon)
})
