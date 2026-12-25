import { Stack, useLocalSearchParams } from "expo-router"
import { RouteScreen } from "@/features/routes/RouteScreen"

/** For example /route/1L. */
export default function RouteRoute() {
  const { id } = useLocalSearchParams<{ id: string }>()
  return (
    <>
      <Stack.Screen options={{ title: "Route" }} />
      <RouteScreen routeId={id} />
    </>
  )
}
