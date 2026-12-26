import { act, cleanup, fireEvent, screen } from "@testing-library/react-native"
import type { Arrival, Vehicle } from "@/data/thebus"
import { showOnMap, type MapRequest } from "@/lib/showOnMap"
import { aRoute, queries } from "@/testing/gtfs"
import { dragSheet, marker, queryMarker, sheetIndex } from "@/testing/map"
import {
  KALIHI,
  PUNCHBOWL,
  TO_KALIHI,
  TO_WAIKIKI,
  aBus,
  lastMove,
  setDirections,
  setLocation,
  setUpData,
  settle,
  showMapScreen,
  useMapTimers,
  wait,
} from "@/testing/mapScreen"
import { pressNth } from "@/testing/screen"
import { anArrival } from "@/testing/thebus"
import { visibleCenter } from "../region"
import { FULL, HALF } from "../sheet/detents"

jest.mock("@/data/gtfs/queries")

const BUS = aBus({ number: "252", tripId: "trip-1" })
const ARRIVAL = anArrival({ route: "2", tripId: "trip-1", vehicle: "252" })

const pill = () => screen.queryByTestId("route-pill")
const row = (headsign = "WAIKIKI") =>
  screen.getByRole("button", { name: new RegExp(`${headsign}.*min`) })
const isPopupOpen = (number = "252") =>
  marker(`bus-${number}`).props.accessibilityLabel.startsWith(`${number}, `)
const MISSING = /Bus 252 stopped reporting/

/** Opens the card of a stop on route 2, with these arrivals. */
async function openStop(arrivals: Arrival[], buses: Vehicle[] = [BUS]) {
  const fakes = await showMapScreen({ arrivals, buses })
  await pressNth("Route 2", 0)
  await settle()
  await fireEvent.press(screen.getByLabelText("Stop 2, PUNCHBOWL"))
  return fakes
}

beforeEach(() => {
  useMapTimers()
  setLocation("denied")
  setUpData()
})
afterEach(async () => {
  await cleanup()
  jest.useRealTimers()
})

describe("a tap on an arrival", () => {
  it("goes to its bus and opens the popup, above the sheet", async () => {
    await openStop([ARRIVAL])
    await dragSheet(FULL)
    await fireEvent.press(row())
    expect(isPopupOpen()).toBe(true)
    expect(sheetIndex()).toBe(HALF)
    const move = lastMove()
    if (move === null) throw new Error("The map didn't move")
    expect(visibleCenter(move, 0.5015).lat).toBeCloseTo(BUS.position.lat)
    expect(row()).toBeSelected()
  })

  it("goes there once, and doesn't follow the bus", async () => {
    const { setBuses } = await openStop([ARRIVAL])
    await fireEvent.press(row())
    const move = lastMove()
    setBuses({ ...BUS, position: { lat: 21.3, lon: -157.85 } })
    await wait(60_000)
    expect(marker("bus-252").props.coordinate.latitude).toBe(21.3)
    expect(lastMove()).toBe(move)
  })

  it("goes to the bus while it is still on the trip before", async () => {
    const earlier = aBus({ tripId: "trip-0", headsign: "KALIHI" })
    await openStop([ARRIVAL], [earlier])
    expect(queryMarker("bus-252")).toBeNull()
    await fireEvent.press(row())
    expect(isPopupOpen()).toBe(true)
    // It isn't on its way to any stop of this direction yet.
    expect(screen.queryByText(/^Next: /)).toBeNull()
  })

  it("draws the road that this bus takes", async () => {
    await openStop([{ ...ARRIVAL, shape: "short-turn" }])
    await fireEvent.press(row())
    expect(queries.shapeById).toHaveBeenLastCalledWith("short-turn")
    await fireEvent.press(screen.getByLabelText("Back to Route 2"))
    expect(queries.shapeById).toHaveBeenLastCalledWith("to-waikiki")
  })

  it("says so if its bus isn't on the map", async () => {
    await openStop([ARRIVAL], [])
    expect(screen.queryByText(MISSING)).toBeNull()
    await fireEvent.press(row())
    screen.getByText(MISSING)
  })

  it("doesn't call the bus missing before the buses are loaded", async () => {
    const { client } = await showMapScreen({ arrivals: [ARRIVAL] })
    client.vehicles.mockReturnValue(new Promise(() => {}))
    await pressNth("Route 2", 0)
    await settle()
    await fireEvent.press(screen.getByLabelText("Stop 2, PUNCHBOWL"))
    await fireEvent.press(row())
    expect(screen.queryByText(MISSING)).toBeNull()
  })
})

describe("a tap on an arrival of another route", () => {
  const OTHER = anArrival({
    route: "8",
    headsign: "ALA MOANA",
    tripId: "trip-8",
    vehicle: "80",
  })

  it("brings its route, and keeps the stop and the arrival", async () => {
    await openStop([OTHER], [BUS, aBus({ number: "80", route: "8" })])
    await fireEvent.press(row("ALA MOANA"))
    await settle()
    screen.getByLabelText("Back to Route 8")
    screen.getByText(`Stop ${PUNCHBOWL.stop_code}`)
    expect(row("ALA MOANA")).toBeSelected()
    expect(isPopupOpen("80")).toBe(true)
    expect(queryMarker("bus-252")).toBeNull()
  })

  it("keeps the route on the map if the other isn't in the data", async () => {
    queries.routeByShortName.mockResolvedValue(null)
    await openStop([OTHER])
    await fireEvent.press(row("ALA MOANA"))
    await settle()
    screen.getByLabelText("Back to Route 2")
  })
})

describe("a request from another screen", () => {
  const request = async (asked: MapRequest) => {
    await act(async () => showOnMap(asked))
    await settle()
  }
  const arrivalRequest = {
    kind: "arrival",
    routeName: "2",
    headsign: "WAIKIKI",
    stopId: PUNCHBOWL.stop_id,
    tripId: "trip-1",
  } as const

  it("shows a stop", async () => {
    await showMapScreen()
    await request({ kind: "stop", stopId: KALIHI.stop_id })
    screen.getByLabelText("Back to nearby stops")
    screen.getByText("Stop 901")
    expect(lastMove()?.longitude).toBe(KALIHI.lon)
  })

  it("shows a route, in place of an open stop or search", async () => {
    await showMapScreen()
    await fireEvent.press(screen.getByLabelText(/^Search stops, routes/))
    await request({ kind: "route", routeId: "id-for-2" })
    expect(screen.queryByLabelText("Close search")).toBeNull()
    screen.getByRole("header", { name: "Route 2" })
  })

  it("shows an arrival with its stop, route and bus", async () => {
    await showMapScreen({ arrivals: [ARRIVAL], buses: [BUS] })
    await request(arrivalRequest)
    screen.getByLabelText("Back to Route 2")
    screen.getByText("Stop 902")
    expect(row()).toBeSelected()
    expect(isPopupOpen()).toBe(true)
  })

  it("shows the route even if another was just shown", async () => {
    await showMapScreen({ arrivals: [ARRIVAL], buses: [BUS] })
    await act(async () => showOnMap({ kind: "route", routeId: "id-for-8" }))
    await request(arrivalRequest)
    screen.getByLabelText("Back to Route 2")
    expect(isPopupOpen()).toBe(true)
  })

  it("goes in the direction that the bus goes", async () => {
    setDirections(TO_KALIHI, TO_WAIKIKI)
    await showMapScreen()
    await request({ ...arrivalRequest, stopId: null, tripId: null })
    screen.getByText("Toward WAIKIKI")
  })

  it("shows only the stop if the route isn't in the data", async () => {
    queries.routeByShortName.mockResolvedValue(null)
    await showMapScreen()
    await request(arrivalRequest)
    screen.getByLabelText("Back to nearby stops")
    expect(pill()).toBeNull()
  })

  it("changes nothing if the data can't be read", async () => {
    queries.stopsByIds.mockRejectedValue(new Error("disk"))
    await showMapScreen()
    await request(arrivalRequest)
    screen.getByText("Nearby Stops")
  })
})

it("finds the route by its number, whatever its case", async () => {
  queries.routeById.mockResolvedValue(aRoute("1L"))
  await openStop([{ ...ARRIVAL, route: "1l" }], [aBus({ route: "1l" })])
  await fireEvent.press(row())
  expect(queries.routeByShortName).not.toHaveBeenCalled()
})
