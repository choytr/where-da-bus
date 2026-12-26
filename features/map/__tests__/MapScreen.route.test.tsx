import { cleanup, screen } from "@testing-library/react-native"
import { aDirection, queries } from "@/testing/gtfs"
import {
  holdMap,
  marker,
  queryMarker,
  settleMap,
  tapMap,
  tapMarker,
  turnMap,
} from "@/testing/map"
import {
  KALIHI,
  PUNCHBOWL,
  TO_WAIKIKI,
  WAIKIKI,
  aBus,
  busNumbers,
  pinIds,
  setDirections,
  setLocation,
  setUpData,
  settle,
  showMapScreen,
  useMapTimers,
  wait,
} from "@/testing/mapScreen"
import { pressNth } from "@/testing/screen"
import { UNREACHABLE } from "@/testing/thebus"
import type { Region } from "../region"

jest.mock("@/data/gtfs/queries")

const FAR_AWAY: Region = {
  latitude: 21.5,
  longitude: -158,
  latitudeDelta: 0.03,
  longitudeDelta: 0.03,
}

/** VoiceOver skips the arrows, and so do queries. */
const HIDDEN = { includeHiddenElements: true }

const pill = () => screen.queryByTestId("route-pill")
const linePoints = () => screen.getByTestId("route-line").props.coordinates
const busStatus = () => screen.getByTestId("bus-status")
const press = (label: string, index = 0) => pressNth(label, index)
const flip = () => press("Show the other direction")

async function showRoute(options?: Parameters<typeof showMapScreen>[0]) {
  const fakes = await showMapScreen(options)
  await press("Route 2")
  await settle()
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

it("replaces the nearby stops with those of the route", async () => {
  await showRoute()
  expect(pill()).not.toBeNull()
  screen.getByRole("header", { name: "Route 2" })
  screen.getByText("Toward WAIKIKI")
  expect(pinIds()).toEqual(["901", "902", "903"])
  screen.getByLabelText("Stop 1, KALIHI")
})

it("draws one pin for a stop that the route serves twice", async () => {
  setDirections(aDirection({ stops: [KALIHI, WAIKIKI, KALIHI] }))
  await showRoute()
  expect(pinIds()).toEqual(["901", "903"])
  screen.getByLabelText("Stop 3, KALIHI")
})

describe("leaving", () => {
  it.each([
    ["the sheet", 0],
    ["the map", 1],
  ])("works from %s", async (_, index) => {
    await showRoute()
    await press("Stop showing this route", index)
    expect(pill()).toBeNull()
    expect(pinIds()).toEqual(["596", "597"])
    expect(linePoints()).toEqual([])
    screen.getByText("Nearby Stops")
  })

  it("isn't done by a tap on the map, or by moving it", async () => {
    await showRoute()
    await tapMap()
    await settleMap(FAR_AWAY)
    expect(pill()).not.toBeNull()
  })

  it("waits for a flip that has just begun", async () => {
    await showRoute()
    await flip()
    await press("Stop showing this route")
    expect(pill()).not.toBeNull()
    await settle()
    expect(pill()).toBeNull()
  })
})

describe("the other direction", () => {
  it("has its own stops and line", async () => {
    await showRoute()
    await flip()
    screen.getByText("Toward KALIHI")
    screen.getByLabelText("Stop 1, WAIKIKI")
    expect(linePoints()[0]).toMatchObject({ latitude: WAIKIKI.lat })
    await settle()
    await flip()
    screen.getByText("Toward WAIKIKI")
  })

  it("isn't offered when there is only one", async () => {
    setDirections(TO_WAIKIKI)
    await showRoute()
    expect(screen.queryByLabelText("Show the other direction")).toBeNull()
  })
})

it("turns off searching around a point", async () => {
  await showRoute()
  await settleMap(FAR_AWAY)
  await holdMap(KALIHI)
  expect(screen.queryByText("Search this area")).toBeNull()
  expect(queryMarker("pending-anchor")).toBeNull()

  await press("Stop showing this route")
  screen.getByText("Search this area")
  await holdMap(KALIHI)
  expect(queryMarker("pending-anchor")).not.toBeNull()
})

it("opens a stop's card, and goes back to the route", async () => {
  await showRoute()
  await press("Stop 2, PUNCHBOWL")
  await press("Back to Route 2")
  screen.getByLabelText("Stop 2, PUNCHBOWL")
})

it("says that the route is loading, or can't be read", async () => {
  queries.routeDirections.mockReturnValue(new Promise(() => {}))
  await showRoute()
  screen.getByText("Loading route…")
  await cleanup()
  queries.routeDirections.mockRejectedValue(new Error("disk"))
  await showRoute()
  screen.getByText(/Something went wrong reading the route list/)
  await press("Stop showing this route")
  expect(pill()).toBeNull()
})

describe("the line", () => {
  it("follows the road, and is always mounted", async () => {
    await showMapScreen()
    expect(linePoints()).toEqual([])
    await press("Route 2")
    expect(queries.shapeById).toHaveBeenLastCalledWith("to-waikiki")
    expect(linePoints()).toHaveLength(3)
  })

  it("isn't drawn from stop to stop when the road isn't known", async () => {
    queries.shapeById.mockResolvedValue(null)
    await showRoute()
    expect(linePoints()).toEqual([])
  })

  it("isn't the line of the route before", async () => {
    await showRoute()
    expect(linePoints()).toHaveLength(3)
    queries.shapeById.mockRejectedValue(new Error("disk"))
    await flip()
    expect(linePoints()).toEqual([])
  })

  it("has the same arrow markers at all times", async () => {
    await showMapScreen()
    const arrows = () => screen.getAllByTestId(/^marker-arrow-/, HIDDEN).length
    expect(arrows()).toBe(40)
    await press("Route 2")
    expect(arrows()).toBe(40)
  })

  it("has arrows that point along it when the map is turned", async () => {
    await showRoute()
    const rotation = () =>
      screen.getByTestId("arrow-0", HIDDEN).props.style[1].transform[0].rotate
    expect(rotation()).toBe("180deg")
    turnMap(90)
    await settleMap(FAR_AWAY)
    expect(rotation()).toBe("90deg")
  })
})

describe("the buses", () => {
  const TO_WAIKIKI_BUS = aBus({ number: "252" })
  const TO_KALIHI_BUS = aBus({ number: "7", headsign: "KALIHI" })
  const LATE_BUS = aBus({ number: "9", adherence: -12 })

  it("are only loaded for a route", async () => {
    const { client } = await showMapScreen({ buses: [TO_WAIKIKI_BUS] })
    expect(client.vehicles).not.toHaveBeenCalled()
    await press("Route 2")
    expect(busNumbers()).toEqual(["252"])
    await press("Stop showing this route")
    await settle()
    expect(busNumbers()).toEqual([])
    await wait(60_000)
    expect(client.vehicles).toHaveBeenCalledTimes(1)
  })

  it("are those of the direction, and counted", async () => {
    const { client } = await showRoute({
      buses: [TO_WAIKIKI_BUS, TO_KALIHI_BUS, LATE_BUS, aBus({ route: "8" })],
    })
    expect(busNumbers()).toEqual(["252", "9"])
    expect(busStatus()).toHaveTextContent(/2 buses · 1 late/)
    await flip()
    expect(busNumbers()).toEqual(["7"])
    expect(busStatus()).toHaveTextContent(/1 bus$/)
    expect(client.vehicles).toHaveBeenCalledTimes(1)
  })

  it("are updated, and dropped when they fall silent", async () => {
    const { client, setBuses } = await showRoute({ buses: [TO_WAIKIKI_BUS] })
    setBuses(LATE_BUS)
    await wait(60_000)
    expect(busNumbers()).toEqual(["9"])
    client.vehicles.mockResolvedValue(UNREACHABLE)
    await wait(60_000)
    expect(busNumbers()).toEqual(["9"])
    await wait(5 * 60_000)
    expect(busNumbers()).toEqual([])
    expect(busStatus()).toHaveTextContent(/Can’t reach the bus service/)
  })

  it("tells looking, none and no connection apart", async () => {
    const { client } = await showMapScreen()
    client.vehicles.mockReturnValue(new Promise(() => {}))
    await press("Route 2")
    expect(busStatus()).toHaveTextContent(/Looking for buses…/)
    await cleanup()

    await showRoute()
    expect(busStatus()).toHaveTextContent(/No buses running/)
  })
})

describe("a bus's popup", () => {
  const isPopupOpen = () =>
    marker("bus-252").props.accessibilityLabel.startsWith("252, ")

  it("opens, closes, and doesn't open the stop below", async () => {
    await showRoute({ buses: [aBus()] })
    await tapMarker("bus-252")
    expect(isPopupOpen()).toBe(true)
    screen.getByLabelText("Stop 1, KALIHI")
    await tapMap()
    expect(isPopupOpen()).toBe(false)
  })

  it("closes when the bus has no next stop and is tapped again", async () => {
    const atTheEnd = { lat: WAIKIKI.lat, lon: WAIKIKI.lon }
    await showRoute({ buses: [aBus({ position: atTheEnd })] })
    await tapMarker("bus-252")
    expect(screen.queryByText(/^Next: /)).toBeNull()
    await tapMarker("bus-252")
    expect(isPopupOpen()).toBe(false)
  })

  it("names the next stop, and opens it with another tap", async () => {
    await showRoute({ buses: [aBus()] })
    await tapMarker("bus-252")
    screen.getByText("Next: PUNCHBOWL")
    await tapMarker("bus-252")
    screen.getByLabelText("Back to Route 2")
    screen.getByText(`Stop ${PUNCHBOWL.stop_code}`)
    expect(isPopupOpen()).toBe(false)
  })

  it("names no stop for a bus far from the line", async () => {
    const elsewhere = { lat: 21.32, lon: -157.9 }
    await showRoute({ buses: [aBus({ position: elsewhere })] })
    await tapMarker("bus-252")
    expect(isPopupOpen()).toBe(true)
    expect(screen.queryByText(/^Next: /)).toBeNull()
  })
})
