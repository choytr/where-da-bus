import { Stack, useLocalSearchParams } from "expo-router"
import { useTheBus } from "@/data/thebus"
import { ArrivalsScreen } from "@/features/arrivals/ArrivalsScreen"

/** For example /stop/596. */
export default function StopRoute() {
  const { code } = useLocalSearchParams<{ code: string }>()
  const { client } = useTheBus()
  // Without a key, `KeyGate` shows its own screen instead of this one.
  if (client === null) return null
  return (
    <>
      <Stack.Screen options={{ title: "Arrivals" }} />
      <ArrivalsScreen stopCode={code} client={client} />
    </>
  )
}
