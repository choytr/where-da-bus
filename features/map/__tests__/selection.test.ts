import { aStop } from "@/testing/gtfs"
import { anArrival } from "@/testing/thebus"
import {
  NOTHING_SELECTED,
  flipped,
  withArrival,
  withBusToggled,
  withNextStop,
  withOnly,
  withRoute,
  withRouteOf,
  withStop,
  withoutStop,
  withoutStopOrBus,
  type Selection,
} from "../selection"

const ROUTE = { routeId: "2", directionIndex: 1 }
const FULL: Selection = {
  mode: ROUTE,
  stop: aStop("596"),
  arrival: anArrival(),
  awaitedTripId: "trip-9",
  busNumber: "252",
}
const ONLY_ROUTE = { ...NOTHING_SELECTED, mode: ROUTE }

describe("a stop", () => {
  it("replaces the one before, along with its arrival", () => {
    expect(withStop(aStop("5"))(FULL)).toEqual({
      ...ONLY_ROUTE,
      stop: aStop("5"),
      busNumber: "252",
    })
  })

  it("keeps the arrival when it is selected again", () => {
    expect(withStop(aStop("596"))(FULL)).toBe(FULL)
  })

  it("closes the bus's popup when it was opened from there", () => {
    expect(withNextStop(aStop("5"))(FULL)).toEqual({
      ...ONLY_ROUTE,
      stop: aStop("5"),
    })
    expect(withNextStop(aStop("596"))(FULL)).toEqual({
      ...FULL,
      busNumber: null,
    })
  })

  it("takes its arrival along when it is closed", () => {
    expect(withoutStop(FULL)).toEqual({ ...ONLY_ROUTE, busNumber: "252" })
    expect(withoutStopOrBus(FULL)).toEqual(ONLY_ROUTE)
  })
})

describe("an arrival", () => {
  it("is no longer awaited", () => {
    const arrival = anArrival({ tripId: "trip-9" })
    expect(withArrival(arrival)(FULL)).toEqual({
      ...FULL,
      arrival,
      awaitedTripId: null,
    })
  })

  it("can bring its route, and stays selected", () => {
    const choice = { routeId: "8" }
    expect(withRouteOf(anArrival(), choice)(FULL)).toEqual({
      ...FULL,
      mode: { routeId: "8", directionIndex: 0 },
    })
  })

  it("can't bring its route after something else was selected", () => {
    const earlier = anArrival({ tripId: "trip-0" })
    expect(withRouteOf(earlier, { routeId: "8" })(FULL)).toBe(FULL)
  })
})

describe("a bus", () => {
  it("opens, is replaced, and closes", () => {
    const opened = withBusToggled("7")(FULL)
    expect(opened.busNumber).toBe("7")
    expect(withBusToggled("7")(opened).busNumber).toBeNull()
  })
})

describe("a route", () => {
  it("starts in its first direction and closes everything else", () => {
    expect(withRoute({ routeId: "8" })(FULL)).toEqual({
      ...NOTHING_SELECTED,
      mode: { routeId: "8", directionIndex: 0 },
    })
  })

  it("keeps its direction when it is picked again", () => {
    expect(withRoute({ routeId: "2" })(FULL).mode).toBe(ROUTE)
  })

  it("can be asked for in a direction", () => {
    const pick = (directionIndex: number) =>
      withRoute({ routeId: "2", directionIndex })(FULL).mode
    expect(pick(0)).toEqual({ routeId: "2", directionIndex: 0 })
    expect(pick(1)).toBe(ROUTE)
  })

  it("flips back and forth, which closes everything else", () => {
    const once = flipped(FULL)
    expect(once).toEqual({
      ...NOTHING_SELECTED,
      mode: { routeId: "2", directionIndex: 0 },
    })
    expect(flipped(once).mode).toEqual(ROUTE)
    expect(flipped(NOTHING_SELECTED)).toBe(NOTHING_SELECTED)
  })
})

describe("withOnly", () => {
  it("clears everything", () => {
    expect(withOnly(null)(FULL)).toEqual(NOTHING_SELECTED)
  })

  it("leaves the route when it goes to a stop", () => {
    const stop = aStop("5")
    expect(withOnly(stop)(FULL)).toEqual({ ...NOTHING_SELECTED, stop })
  })

  it("can show a stop, a route and the trip to wait for at once", () => {
    const stop = aStop("5")
    expect(withOnly(stop, { routeId: "8" }, "trip-3")(FULL)).toEqual({
      ...NOTHING_SELECTED,
      mode: { routeId: "8", directionIndex: 0 },
      stop,
      awaitedTripId: "trip-3",
    })
  })
})
