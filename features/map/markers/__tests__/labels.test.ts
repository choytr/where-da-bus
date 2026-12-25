import type { StopWithDistance } from "@/data/gtfs/types"
import { aNearbyStop } from "@/testing/gtfs"
import type { Region } from "../../region"
import { placeLabels, scaleOf, type LabelledBus } from "../labels"

const LAT = 21.3069
const LON = -157.8583
/** One point is one step of this many degrees, both ways. */
const POINT = 0.00001
const CLOSE: Region = {
  latitude: LAT,
  longitude: LON,
  latitudeDelta: 700 * POINT,
  longitudeDelta: 400 * POINT,
}
const FAR = { ...CLOSE, latitudeDelta: 0.09, longitudeDelta: 0.09 }

/** Places things by points right of and below the middle of the screen. */
const at = (right: number, down: number) => ({
  lat: LAT - down * POINT,
  lon: LON + right * POINT,
})
const stop = (id: string, right: number, down: number, meters = 0) =>
  aNearbyStop(id, meters, at(right, down))
const bus = (number: string, right: number, down: number): LabelledBus => ({
  number,
  ...at(right, down),
})

function place(
  stops: StopWithDistance[],
  buses: LabelledBus[] = [],
  {
    camera = CLOSE,
    visibleHeight = 700,
    stopId = null,
    busNumber = null,
    arrivalBusNumber = null,
  }: {
    camera?: Region
    visibleHeight?: number
    stopId?: string | null
    busNumber?: string | null
    arrivalBusNumber?: string | null
  } = {},
) {
  const { stops: names, buses: numbers } = placeLabels({
    stops,
    buses,
    camera,
    viewport: { width: 400, height: 700, visibleHeight },
    selected: { stopId, busNumber, arrivalBusNumber },
  })
  return {
    stops: Object.fromEntries(names),
    buses: Object.fromEntries(numbers),
  }
}

describe("scaleOf", () => {
  it("shows icons when zoomed in and dots when zoomed out", () => {
    expect(scaleOf({ ...CLOSE, longitudeDelta: 0.022 })).toBe("street")
    expect(scaleOf({ ...CLOSE, longitudeDelta: 0.0221 })).toBe("route")
  })
})

describe("the names of stops", () => {
  it("go below their markers", () => {
    const stops = [stop("a", 0, -100), stop("b", 0, 0), stop("c", 0, 100)]
    expect(place(stops).stops).toEqual({ a: "below", b: "below", c: "below" })
  })

  it("go above if there is a marker or another label below", () => {
    const stops = [stop("near", 0, 0, 10), stop("far", 0, 30, 20)]
    expect(place(stops).stops).toEqual({ near: "above", far: "below" })
  })

  it("are left out if there is no room on either side", () => {
    const stops = [
      stop("middle", 0, 0, 10),
      stop("under", 0, 34, 20),
      stop("over", 0, -34, 30),
    ]
    expect(place(stops).stops).toEqual({ under: "below", over: "above" })
  })

  it("don't cover a marker that isn't labelled itself", () => {
    const stops = [stop("a", 0, 0)]
    const hiddenBySheet = stop("hidden", 0, 35, 5)
    const options = { visibleHeight: 360 }
    expect(place(stops, [], options).stops).toEqual({ a: "below" })
    expect(place([...stops, hiddenBySheet], [], options).stops).toEqual({
      a: "above",
    })
  })

  it("go to the nearest stops first, and only to a few", () => {
    const stops = Array.from({ length: 12 }, (_, index) =>
      stop(
        `s${index}`,
        index % 2 === 0 ? -100 : 100,
        Math.floor(index / 2) * 100 - 300,
        120 - index,
      ),
    )
    const nearest = ["s6", "s7", "s8", "s9", "s10", "s11"]
    expect(Object.keys(place(stops).stops).sort()).toEqual(nearest.sort())
  })

  it("aren't wasted on stops off the screen or under the sheet", () => {
    const stops = [
      stop("left", -300, 0, 1),
      stop("sheet", 0, 200, 2),
      stop("visible", 0, 0, 3),
    ]
    expect(place(stops, [], { visibleHeight: 400 }).stops).toEqual({
      visible: "below",
    })
  })

  it("don't change the order of the list they come from", () => {
    const stops = [stop("far", 0, -100, 20), stop("near", 0, 100, 10)]
    place(stops)
    expect(stops.map(({ stop_id }) => stop_id)).toEqual(["far", "near"])
  })
})

describe("the selected stop", () => {
  const crowd = [stop("a", 0, 0, 1), stop("b", 0, 34, 2), stop("c", 0, -34, 3)]

  it("is always labelled, before all the others", () => {
    expect(place(crowd, [], { stopId: "a" }).stops).toMatchObject({
      a: "below",
    })
  })

  it("is the only one labelled when zoomed out", () => {
    expect(place(crowd, [], { camera: FAR }).stops).toEqual({})
    expect(place(crowd, [], { camera: FAR, stopId: "b" }).stops).toEqual({
      b: "below",
    })
  })
})

describe("the numbers of buses", () => {
  it("go before the names of stops", () => {
    const labels = place([stop("a", 0, 0)], [bus("252", 0, 60)])
    expect(labels).toEqual({ stops: { a: "above" }, buses: { 252: "below" } })
  })

  it("don't cover a stop", () => {
    expect(place([stop("a", 0, 30)], [bus("252", 0, 0)]).buses).toEqual({
      252: "above",
    })
  })

  it("are only shown on a few, and leave labels for the stops", () => {
    const buses = Array.from({ length: 6 }, (_, index) =>
      bus(`${index}`, -100, index * 100 - 300),
    )
    const labels = place([stop("a", 100, 0)], buses)
    expect(Object.keys(labels.buses)).toEqual(["0", "1", "2", "3"])
    expect(labels.stops).toEqual({ a: "below" })
  })

  it("are only on selected buses when zoomed out", () => {
    const buses = [bus("1", 0, 0), bus("2", 0, 0), bus("3", 0, 0)]
    const options = { camera: FAR, busNumber: "1", arrivalBusNumber: "3" }
    expect(place([], buses, options).buses).toEqual({ 1: "below", 3: "below" })
  })
})

describe("a bus's popup", () => {
  it("needs more room than a number", () => {
    const stops = [stop("a", 0, 80)]
    const buses = [bus("252", 0, 0)]
    expect(place(stops, buses).buses).toEqual({ 252: "below" })
    expect(place(stops, buses, { busNumber: "252" }).buses).toEqual({
      252: "above",
    })
  })

  it("is placed before the numbers of other buses", () => {
    const buses = [bus("1", 0, 100), bus("2", 0, 0)]
    expect(place([], buses, { busNumber: "2" }).buses).toEqual({
      1: "below",
      2: "above",
    })
  })
})
