import { fireEvent, screen } from "@testing-library/react-native"
import { router } from "expo-router"
import { NOTICES, RouteScreen } from "@/features/routes/RouteScreen"
import { ATTRIBUTION } from "@/lib/legal"
import { showOnMap } from "@/lib/showOnMap"
import { SKYLINE, aDirection, aRoute, aStop, queries } from "@/testing/gtfs"
import { mockRowMenu } from "@/testing/rowMenu"
import { nthByLabel, pressNth, renderScreen } from "@/testing/screen"

jest.mock("@/data/gtfs/queries")
jest.mock("@/lib/showOnMap", () => ({ showOnMap: jest.fn() }))

const kalihi = aStop("3152", { stop_name: "KALIHI TRANSIT CENTER" })
const dillingham = aStop("3223", { stop_name: "DILLINGHAM BL" })

const show = () => renderScreen(<RouteScreen routeId="31" />)

beforeEach(() => {
  jest.clearAllMocks()
  queries.routeById.mockResolvedValue(aRoute("1", { route_id: "31" }))
  queries.routeDirections.mockResolvedValue([
    aDirection({ stops: [kalihi, dillingham] }),
    aDirection({ directionId: "1", stops: [dillingham, kalihi] }),
  ])
})

it("shows the route and the attribution", async () => {
  await show()
  screen.getByText("Route 1")
  screen.getByText("ROUTE 1 LONG NAME")
  screen.getByText(ATTRIBUTION)
})

it("shows a route without a number by its name, once", async () => {
  queries.routeById.mockResolvedValue(SKYLINE)
  await show()
  screen.getByText("SKYLINE")
})

it("lists the stops of each direction in order, and opens one", async () => {
  await show()
  const stops = screen.getAllByLabelText(/^Arrivals at/)
  expect(stops.map(stop => stop.props.accessibilityLabel)).toEqual([
    "Arrivals at KALIHI TRANSIT CENTER",
    "Arrivals at DILLINGHAM BL",
    "Arrivals at DILLINGHAM BL",
    "Arrivals at KALIHI TRANSIT CENTER",
  ])
  screen.getByText("Toward DILLINGHAM BL")

  await pressNth("Arrivals at DILLINGHAM BL", 0)
  expect(router.push).toHaveBeenCalledWith("/stop/3223")
})

it("shows the route or one of its stops on the map", async () => {
  await show()
  await fireEvent.press(screen.getByText("Show route on map"))
  expect(showOnMap).toHaveBeenCalledWith({ kind: "route", routeId: "31" })

  const menu = mockRowMenu()
  await fireEvent(nthByLabel("Arrivals at DILLINGHAM BL", 0), "longPress")
  menu.choose("Show stop on map")
  expect(showOnMap).toHaveBeenCalledWith({ kind: "stop", stopId: "3223" })
})

it("says that it is loading", async () => {
  queries.routeById.mockReturnValue(new Promise(() => {}))
  await show()
  screen.getByText(NOTICES.loading)
})

it("can try again if the data can't be read", async () => {
  queries.routeDirections.mockRejectedValueOnce(new Error("database is locked"))
  await show()
  screen.getByText(NOTICES.failed)
  await fireEvent.press(screen.getByText("Try again"))
  screen.getByText("Route 1")
})

it("says so if there is no such route", async () => {
  queries.routeById.mockResolvedValue(null)
  queries.routeDirections.mockResolvedValue([])
  await show()
  screen.getByText(NOTICES.unknownRoute)
  expect(screen.queryByText(NOTICES.noStops)).toBeNull()
  expect(screen.queryByText("Show route on map")).toBeNull()
})

it("says so if the route has no stops", async () => {
  queries.routeDirections.mockResolvedValue([])
  await show()
  screen.getByText(NOTICES.noStops)
})
