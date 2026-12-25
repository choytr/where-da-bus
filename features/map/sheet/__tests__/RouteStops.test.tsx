import { StyleSheet } from "react-native"
import { act, fireEvent, screen } from "@testing-library/react-native"
import { router } from "expo-router"
import { SKYLINE, aDirection, aNearbyStop, aRoute } from "@/testing/gtfs"
import { mockRowMenu } from "@/testing/rowMenu"
import { renderScreen } from "@/testing/screen"
import type { RouteLayer } from "../../route/useRouteLayer"
import { BAND_HEIGHT } from "../detents"
import { RouteStops } from "../RouteStops"

const STOPS = [aNearbyStop("9", 900), aNearbyStop("5", 100)]
const LAYER: RouteLayer = {
  status: "ready",
  route: aRoute("2"),
  direction: aDirection({ stops: STOPS }),
  canFlip: true,
  stops: STOPS,
  line: [],
  buses: [],
  busStatus: { text: "3 buses · 1 late", failed: false },
  selectedBus: null,
  nextStop: null,
  arrivalBus: null,
  isArrivalBusMissing: false,
}

async function show(changes: Partial<RouteLayer> = {}) {
  const handlers = {
    onSelect: jest.fn(),
    onFlip: jest.fn(),
    onLeave: jest.fn(),
  }
  await renderScreen(
    <RouteStops layer={{ ...LAYER, ...changes }} {...handlers} />,
  )
  return handlers
}
const button = (name: string) => screen.getByRole("button", { name })

it("names the route, where it goes, and how its buses are doing", async () => {
  await show()
  screen.getByRole("header", { name: "Route 2" })
  screen.getByText("Toward STOP 5")
  screen.getByText("· 3 buses · 1 late")
})

it("names a route without a number after its long name", async () => {
  await show({ route: SKYLINE })
  screen.getByRole("header", { name: "SKYLINE" })
})

it("lists the stops in the order of the route, not by distance", async () => {
  const { onSelect } = await show()
  const rows = screen.getAllByLabelText(/^Stop \d/)
  expect(rows.map(row => row.props.accessibilityLabel)).toEqual([
    "Stop 1, STOP 9",
    "Stop 2, STOP 5",
  ])
  await fireEvent.press(screen.getByLabelText("Stop 2, STOP 5"))
  expect(onSelect).toHaveBeenCalledWith(STOPS[1])
})

it("lists a stop twice if the bus comes back to it", async () => {
  await show({ stops: [...STOPS, ...STOPS.slice(0, 1)] })
  expect(screen.getAllByText("STOP 9")).toHaveLength(2)
})

it("flips the direction, and leaves the route", async () => {
  const { onFlip, onLeave } = await show()
  await fireEvent.press(button("Show the other direction"))
  expect(onFlip).toHaveBeenCalledTimes(1)
  await fireEvent.press(button("Stop showing this route"))
  expect(onLeave).toHaveBeenCalledTimes(1)
})

it("can't flip a route with one direction", async () => {
  await show({ canFlip: false })
  expect(screen.queryByLabelText("Show the other direction")).toBeNull()
})

it.each([
  ["loading", "Loading route…"],
  ["ready", "No stops are recorded for this direction."],
  ["failed", /Something went wrong reading the route list/],
] as const)("explains an empty list when %s", async (status, text) => {
  await show({ status, route: null, direction: null, stops: [] })
  screen.getByText(text)
  screen.getByRole("header", { name: "Route" })
})

it("always has a heading of the same height", async () => {
  await show({
    busStatus: { text: "Can’t reach the bus service", failed: true },
  })
  const { style } = screen.getByTestId("sheet-band").props
  expect(StyleSheet.flatten(style).height).toBe(BAND_HEIGHT)
})

it("has a menu on every stop, to open or star it", async () => {
  const menu = mockRowMenu()
  await show()
  const openMenu = () =>
    fireEvent(screen.getByLabelText("Stop 2, STOP 5"), "longPress")
  await openMenu()
  await act(async () => menu.choose("Open arrivals"))
  expect(router.push).toHaveBeenCalledWith("/stop/5")

  await act(async () => menu.choose("Add to favorites"))
  await openMenu()
  await act(async () => menu.choose("Remove from favorites"))
  await openMenu()
  expect(menu.labels()).toContain("Add to favorites")
})
