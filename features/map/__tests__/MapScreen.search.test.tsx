import { cleanup, fireEvent, screen } from "@testing-library/react-native"
import * as Location from "expo-location"
import { router } from "expo-router"
import { queries } from "@/testing/gtfs"
import { sheetIndex, tapMarker } from "@/testing/map"
import {
  NEXT_NEAREST,
  ROUTE,
  lastMove,
  settle,
  setLocation,
  setUpData,
  showMapScreen,
  useMapTimers,
} from "@/testing/mapScreen"
import { pressNth } from "@/testing/screen"
import { HALF } from "../sheet/detents"

jest.mock("@/data/gtfs/queries")

const lastQuery = () => queries.nearby.mock.lastCall?.[0]
const pill = () => screen.queryByTestId("route-pill")

async function search(filter: "address" | "stops" | "routes", text: string) {
  await fireEvent.press(
    screen.getByRole("button", { name: "Search stops, routes, addresses" }),
  )
  await fireEvent.press(screen.getByLabelText(`Search by ${filter}`))
  await fireEvent.changeText(screen.getByLabelText(/^Find a/), text)
  await settle()
}
const isOpen = () => screen.queryByLabelText("Close search") !== null

beforeEach(() => {
  useMapTimers()
  setLocation("denied")
  setUpData()
  queries.searchByName.mockResolvedValue([NEXT_NEAREST])
  queries.searchRoutes.mockResolvedValue([ROUTE])
})
afterEach(async () => {
  await cleanup()
  jest.useRealTimers()
})

it("closes without moving the map", async () => {
  await showMapScreen()
  await search("stops", "alakea")
  await fireEvent.press(screen.getByLabelText("Close search"))
  expect(isOpen()).toBe(false)
  expect(lastMove()).toBeNull()
  expect(queries.nearby).toHaveBeenCalledTimes(1)
})

it("goes to a stop, and leaves the route that was on the map", async () => {
  await showMapScreen()
  await pressNth("Route 2", 0)
  expect(pill()).not.toBeNull()
  await search("stops", "alakea")
  await fireEvent.press(screen.getByText("KING ST + ALAKEA ST"))
  await settle()

  expect(isOpen()).toBe(false)
  expect(pill()).toBeNull()
  screen.getByLabelText("Back to nearby stops")
  const { lat, lon } = NEXT_NEAREST
  expect(lastQuery()).toEqual({ lat, lon })
  expect(lastMove()?.longitude).toBe(lon)
  expect(sheetIndex()).toBe(HALF)
  // It is its own anchor.
  expect(screen.queryByText("0 m")).toBeNull()
  expect(router.push).not.toHaveBeenCalled()
})

it("puts a route on the map", async () => {
  await showMapScreen()
  await tapMarker("596")
  await search("routes", "2")
  await fireEvent.press(screen.getByText(/ROUTE 2 LONG NAME/))
  expect(isOpen()).toBe(false)
  screen.getByRole("header", { name: "Route 2" })
})

it("goes to an address, and leaves everything else", async () => {
  jest
    .mocked(Location.geocodeAsync)
    .mockResolvedValue([{ latitude: 21.2982, longitude: -157.8188 }])
  jest.mocked(Location.reverseGeocodeAsync).mockResolvedValue([])
  await showMapScreen()
  await pressNth("Route 2", 0)
  await search("address", "2500 campus rd")
  await fireEvent(screen.getByLabelText("Find an address"), "submitEditing")
  await fireEvent.press(screen.getByLabelText("Go to 2500 campus rd"))
  await settle()

  expect(isOpen()).toBe(false)
  expect(pill()).toBeNull()
  screen.getByText("Nearby Stops")
  expect(lastQuery()).toEqual({ lat: 21.2982, lon: -157.8188 })
  expect(lastMove()?.longitude).toBe(-157.8188)
})
