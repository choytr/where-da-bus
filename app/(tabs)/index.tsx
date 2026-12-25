import { useBottomTabBarHeight } from "expo-router/js-tabs"
import { useTheBus } from "@/data/thebus"
import { MapScreen } from "@/features/map/MapScreen"

export default function MapTab() {
  const { client } = useTheBus()
  // Read here because it throws without a tab bar, like in the map's tests.
  const tabBarHeight = useBottomTabBarHeight()
  // Without a key, `KeyGate` shows its own screen instead of this one.
  if (client === null) return null
  return <MapScreen client={client} tabBarHeight={tabBarHeight} />
}
