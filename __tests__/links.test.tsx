import type { ReactElement } from "react"
import { screen } from "@testing-library/react-native"
import { useLocalSearchParams } from "expo-router"
import RouteRoute from "@/app/route/[id]"
import StopRoute from "@/app/stop/[code]"
import { TheBusProvider } from "@/data/thebus"
import { aRoute, aStop, queries } from "@/testing/gtfs"
import { memoryKeyStorage } from "@/testing/keyStorage"
import { renderScreen } from "@/testing/screen"

jest.mock("@/data/gtfs/queries")
jest.mock("expo-router", () => ({
  Stack: { Screen: () => null },
  useLocalSearchParams: jest.fn(),
}))

const params = jest.mocked(useLocalSearchParams)
const request = jest.spyOn(globalThis, "fetch")

beforeEach(() => {
  jest.clearAllMocks()
  request.mockImplementation(async () => new Response(null, { status: 404 }))
})

const show = (route: ReactElement, key?: null) =>
  renderScreen(
    <TheBusProvider storage={memoryKeyStorage(key)}>{route}</TheBusProvider>,
  )

it("/stop/596 asks for the arrivals at stop 596", async () => {
  params.mockReturnValue({ code: "596" })
  queries.searchByCode.mockResolvedValue(aStop("596"))
  await show(<StopRoute />)
  expect(request).toHaveBeenCalledWith(
    expect.stringMatching(/arrivals.*stop=596\b/),
    expect.anything(),
  )
  screen.getByText("Could not reach the bus service.")
})

it("/stop/596 asks for nothing without a key", async () => {
  params.mockReturnValue({ code: "596" })
  await show(<StopRoute />, null)
  expect(request).not.toHaveBeenCalled()
})

it("/route/13 shows the route with that id, which is route 14", async () => {
  params.mockReturnValue({ id: "13" })
  queries.routeById.mockResolvedValue(aRoute("14", { route_id: "13" }))
  await show(<RouteRoute />)
  expect(queries.routeById).toHaveBeenCalledWith("13")
  screen.getByText("Route 14")
})
