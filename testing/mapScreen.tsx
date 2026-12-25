import { act, screen } from "@testing-library/react-native"
import * as Location from "expo-location"
import type { RouteDirection, RouteSummary, Stop } from "@/data/gtfs/types"
import type { Arrival, Vehicle } from "@/data/thebus"
import { MapScreen } from "@/features/map/MapScreen"
import { aDirection, aNearbyStop, aRoute, aStop, queries } from "./gtfs"
import { permission, position } from "./location"
import { animateToRegion } from "./map"
import { renderScreen } from "./screen"
import { SERVER_TIME, aBoard, aFleet, aVehicle, fakeClient, ok } from "./thebus"

/** Two stops near the anchor, 400 meters apart. */
export const NEAR = aNearbyStop("596", 120, {
  stop_name: "KING ST + BISHOP ST",
  lat: 21.308,
  lon: -157.858,
})
export const NEXT_NEAREST = aNearbyStop("597", 340, {
  stop_name: "KING ST + ALAKEA ST",
  lat: 21.306,
  lon: -157.861,
})

/** Route 2 goes straight south from Kalihi, through Punchbowl, to Waikiki. */
export const ROUTE = aRoute("2")
export const KALIHI = aStop("901", {
  stop_name: "KALIHI",
  lat: 21.34,
  lon: -157.85,
})
export const PUNCHBOWL = aStop("902", {
  stop_name: "PUNCHBOWL",
  lat: 21.31,
  lon: -157.85,
})
export const WAIKIKI = aStop("903", {
  stop_name: "WAIKIKI",
  lat: 21.28,
  lon: -157.85,
})
const STOPS = [KALIHI, PUNCHBOWL, WAIKIKI]
export const TO_WAIKIKI = aDirection({
  directionId: "0",
  shapeId: "to-waikiki",
  headsigns: ["WAIKIKI"],
  stops: STOPS,
})
export const TO_KALIHI = aDirection({
  directionId: "1",
  shapeId: "to-kalihi",
  headsigns: ["KALIHI"],
  stops: [...STOPS].reverse(),
})

const pointsOf = (stops: readonly Stop[]) =>
  stops.map(({ lat, lon }) => ({ lat, lon }))

/** Between Kalihi and Punchbowl. */
export const aBus = (changes: Partial<Vehicle> = {}) =>
  aVehicle({ route: "2", position: { lat: 21.32, lon: -157.85 }, ...changes })

/** Makes every query find something. Tests change what they are about. */
export function setUpData() {
  queries.nearby.mockResolvedValue([NEAR, NEXT_NEAREST])
  queries.routesForStops.mockImplementation(
    async ids => new Map(ids.map(id => [id, [ROUTE]])),
  )
  queries.routeById.mockImplementation(async id => routeWithId(id))
  queries.routeDirections.mockResolvedValue([TO_WAIKIKI, TO_KALIHI])
  queries.shapeById.mockImplementation(async id =>
    pointsOf(id === "to-kalihi" ? TO_KALIHI.stops : TO_WAIKIKI.stops),
  )
  queries.stopsByIds.mockImplementation(async ids =>
    [NEAR, NEXT_NEAREST, ...STOPS].filter(({ stop_id }) =>
      ids.includes(stop_id),
    ),
  )
}

/** The reverse of `aRoute`. */
export const routeWithId = (id: string): RouteSummary =>
  aRoute(id.replace("id-for-", ""))

export function setDirections(...directions: RouteDirection[]) {
  queries.routeDirections.mockResolvedValue(directions)
}

/** Renders the map tab. The rider hasn't been asked for their location yet. */
export async function showMapScreen({
  arrivals = [],
  buses = [],
}: { arrivals?: Arrival[]; buses?: Vehicle[] } = {}) {
  const client = fakeClient()
  const setArrivals = (...next: Arrival[]) =>
    client.arrivals.mockResolvedValue(ok(aBoard(...next)))
  const setBuses = (...next: Vehicle[]) =>
    client.vehicles.mockResolvedValue(ok(aFleet(...next)))
  setArrivals(...arrivals)
  setBuses(...buses)
  await renderScreen(<MapScreen client={client} tabBarHeight={83} />)
  return { client, setArrivals, setBuses }
}

/** Lets time pass, and whatever was waiting for it happen. */
export const wait = (ms: number) =>
  act(async () => {
    jest.advanceTimersByTime(ms)
  })
/** Longer than a change of route has to wait for the one before. */
export const settle = () => wait(500)

export const useMapTimers = () => jest.useFakeTimers({ now: SERVER_TIME })

/** Where the app last moved the map to, or null if it didn't. */
export const lastMove = () => animateToRegion.mock.lastCall?.[0] ?? null

export const pinIds = () =>
  screen.getAllByTestId(/^marker-\d+$/).map(pin => String(pin.props.identifier))
export const busNumbers = () =>
  screen
    .queryAllByTestId(/^marker-bus-/)
    .map(bus => String(bus.props.identifier).replace("bus-", ""))

export const RIDER = { lat: 21.29, lon: -157.82 }

export function setLocation(answer: "granted" | "denied" | "error") {
  jest
    .mocked(Location.requestForegroundPermissionsAsync)
    .mockReset()
    .mockResolvedValue(permission(answer === "denied" ? "denied" : "granted"))
  jest
    .mocked(Location.getForegroundPermissionsAsync)
    .mockReset()
    .mockResolvedValue(permission(answer === "denied" ? "denied" : "granted"))
  const find = jest.mocked(Location.getCurrentPositionAsync).mockReset()
  if (answer === "error") find.mockRejectedValue(new Error("no signal"))
  else find.mockResolvedValue(position(RIDER))
}
