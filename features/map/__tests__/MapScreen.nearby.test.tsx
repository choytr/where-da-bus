import {
  act,
  cleanup,
  fireEvent,
  screen,
  within,
} from "@testing-library/react-native"
import { ATTRIBUTION } from "@/lib/legal"
import { queries } from "@/testing/gtfs"
import {
  dragSheet,
  holdMap,
  marker,
  queryMarker,
  settleMap,
  sheetIndex,
  snapToIndex,
  tapMap,
  tapMarker,
  theMap,
} from "@/testing/map"
import {
  NEAR,
  NEXT_NEAREST,
  lastMove,
  pinIds,
  setLocation,
  setUpData,
  showMapScreen,
  useMapTimers,
  wait,
} from "@/testing/mapScreen"
import { anArrival } from "@/testing/thebus"
import { visibleCenter, type Region } from "../region"
import { FULL, HALF, PEEK } from "../sheet/detents"
import { FALLBACK_ANCHOR } from "../useAnchoredStops"

jest.mock("@/data/gtfs/queries")

const CLOSE: Region = {
  latitude: 21.307,
  longitude: -157.859,
  latitudeDelta: 0.02,
  longitudeDelta: 0.01,
}
const AWAY: Region = { ...CLOSE, latitude: 21.45 }
const SOMEWHERE = { lat: 21.4, lon: -157.9 }

/** Not its pin, which has the same name. */
const nearestRow = () =>
  within(screen.getByTestId("nearby-stops")).getByText("KING ST + BISHOP ST")
const card = () => screen.queryByLabelText("Back to nearby stops")
const searchArea = () => screen.queryByText("Search this area")
const lastQuery = () => queries.nearby.mock.lastCall?.[0]

beforeEach(() => {
  useMapTimers()
  setLocation("denied")
  setUpData()
})
afterEach(async () => {
  await cleanup()
  jest.useRealTimers()
})

it("shows the same stops on the map and in the sheet", async () => {
  await showMapScreen()
  expect(pinIds()).toEqual(["596", "597"])
  screen.getByRole("header", { name: "Nearby Stops" })
  nearestRow()
  await dragSheet(HALF)
  screen.getByText(ATTRIBUTION)
})

it.each([
  ["nothing is nearby", [], "No stops within walking distance of here."],
  ["it failed", null, "Could not read the stop list on this device."],
])("says that %s", async (_, stops, text) => {
  if (stops === null) queries.nearby.mockRejectedValue(new Error("disk"))
  else queries.nearby.mockResolvedValue(stops)
  await showMapScreen()
  screen.getByText(text)
})

it("only writes names on the map when zoomed in", async () => {
  await showMapScreen()
  const name = () => marker("596").children[0]
  const nameOnMap = () => {
    const box = name()
    if (box === undefined || typeof box === "string") throw new Error("No box")
    return box.children[1]
  }
  expect(nameOnMap()).toHaveStyle({ opacity: 0 })
  await settleMap(CLOSE)
  expect(nameOnMap()).toHaveStyle({ opacity: 1 })
})

describe("a stop", () => {
  it("opens from its pin, without moving the map", async () => {
    await showMapScreen({ arrivals: [anArrival({ headsign: "AIRPORT" })] })
    await tapMarker("596")
    expect(card()).not.toBeNull()
    screen.getByText("AIRPORT")
    expect(sheetIndex()).toBe(HALF)
    expect(lastMove()).toBeNull()
  })

  it("opens from the list, and is centered above the sheet", async () => {
    await showMapScreen()
    await fireEvent.press(nearestRow())
    expect(card()).not.toBeNull()
    expect(sheetIndex()).toBe(HALF)
    const move = lastMove()
    if (move === null) throw new Error("The map didn't move")
    // The middle height covers half of the map.
    expect(visibleCenter(move, 0.5015).lat).toBeCloseTo(NEAR.lat)
    expect(move.longitude).toBe(NEAR.lon)
  })

  it("lowers a sheet that would cover it", async () => {
    await showMapScreen()
    await dragSheet(FULL)
    await fireEvent.press(nearestRow())
    expect(snapToIndex.mock.calls).toEqual([[HALF]])
  })

  it("closes with its back button, or with a tap on the map", async () => {
    await showMapScreen()
    await tapMarker("596")
    await fireEvent.press(screen.getByLabelText("Back to nearby stops"))
    expect(card()).toBeNull()
    await tapMarker("596")
    await tapMap()
    expect(card()).toBeNull()
    screen.getByText("Nearby Stops")
  })

  it("is the only one whose arrivals are loaded", async () => {
    const { client } = await showMapScreen()
    const asked = () => client.arrivals.mock.calls.map(([code]) => code)
    expect(asked()).toEqual([])
    await tapMarker("596")
    await tapMarker("597")
    expect(asked()).toEqual(["596", "597"])
    await wait(60_000)
    expect(asked()).toEqual(["596", "597", "597"])
    await tapMap()
    await wait(60_000)
    expect(client.arrivals).toHaveBeenCalledTimes(3)
  })

  it("shows how far it is, from the anchor", async () => {
    await showMapScreen()
    await tapMarker("597")
    screen.getByText("297 m")
  })
})

it("doesn't zoom when two pins are tapped quickly", async () => {
  await showMapScreen()
  const zoomEnabled = () => theMap().props.zoomEnabled
  await tapMarker("596")
  expect(zoomEnabled()).toBe(false)
  await wait(200)
  await tapMarker("597")
  await wait(200)
  expect(zoomEnabled()).toBe(false)
  await wait(120)
  expect(zoomEnabled()).toBe(true)
})

it("doesn't take taps on the map at full height", async () => {
  await showMapScreen()
  await tapMarker("596")
  await dragSheet(FULL)
  await tapMap()
  expect(card()).not.toBeNull()
})

describe("Search this area", () => {
  it("is offered away from the anchor, and moves only the anchor", async () => {
    await showMapScreen()
    expect(searchArea()).toBeNull()
    await settleMap(AWAY)
    await fireEvent.press(screen.getByText("Search this area"))
    expect(lastQuery()?.lat).toBeCloseTo(21.45, 1)
    expect(lastQuery()?.lon).toBeCloseTo(-157.859)
    expect(lastMove()).toBeNull()
    expect(searchArea()).toBeNull()
  })

  it("closes the stop that is open", async () => {
    await showMapScreen()
    await tapMarker("596")
    await settleMap(AWAY)
    await fireEvent.press(screen.getByText("Search this area"))
    expect(card()).toBeNull()
  })
})

describe("holding a finger on the map", () => {
  const pending = () => queryMarker("pending-anchor")

  it("offers to search there, and moves nothing until it's taken", async () => {
    await showMapScreen()
    await holdMap(SOMEWHERE)
    expect(marker("pending-anchor").props.coordinate).toEqual({
      latitude: SOMEWHERE.lat,
      longitude: SOMEWHERE.lon,
    })
    expect(queries.nearby).toHaveBeenCalledTimes(1)
    expect(lastMove()).toBeNull()

    await settleMap(CLOSE)
    await tapMarker("pending-anchor")
    expect(lastQuery()).toEqual(SOMEWHERE)
    expect(pending()).toBeNull()
    // The rider's zoom stays.
    expect(lastMove()).toMatchObject({ longitudeDelta: CLOSE.longitudeDelta })
  })

  it("moves the offer when it's done again", async () => {
    await showMapScreen()
    await holdMap(NEAR)
    await holdMap(SOMEWHERE)
    expect(screen.getAllByTestId("marker-pending-anchor")).toHaveLength(1)
    await tapMarker("pending-anchor")
    expect(lastQuery()).toEqual(SOMEWHERE)
  })

  it("is taken back by a tap on the map, but not by a stop", async () => {
    await showMapScreen()
    await holdMap(SOMEWHERE)
    await tapMarker("596")
    expect(pending()).not.toBeNull()
    expect(card()).not.toBeNull()
    await tapMap()
    expect(pending()).toBeNull()
    expect(lastQuery()).toEqual(FALLBACK_ANCHOR)
  })

  it("closes the open stop when it's taken", async () => {
    await showMapScreen()
    await tapMarker("596")
    await holdMap(SOMEWHERE)
    await tapMarker("pending-anchor")
    expect(card()).toBeNull()
  })
})

it("fits the sheet to the map's real height", async () => {
  await showMapScreen()
  const heights = () => screen.getByTestId("bottom-sheet").props.snapPoints
  const [peekOverTabBar] = heights()
  const root = theMap().parent?.parent
  if (root === null || root === undefined) throw new Error("No screen")
  // 83 points lower than the window, so the tab bar is below the map.
  const { height } = jest.requireActual("react-native").Dimensions.get("window")
  await act(async () => {
    await fireEvent(root, "layout", {
      nativeEvent: { layout: { height: height - 83 } },
    })
  })
  expect(heights()[PEEK]).toBe(peekOverTabBar - 83)
  expect(heights()[HALF]).toBe(Math.round((height - 83) * 0.4985))
})

it("keeps the list of the stops when the next ones are loading", async () => {
  await showMapScreen()
  queries.nearby.mockReturnValue(new Promise(() => {}))
  await settleMap(AWAY)
  await fireEvent.press(screen.getByText("Search this area"))
  expect(pinIds()).toEqual([NEAR.stop_id, NEXT_NEAREST.stop_id])
})
