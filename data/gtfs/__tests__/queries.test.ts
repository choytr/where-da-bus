import { renderHook } from "@testing-library/react-native"
import { NEARBY_RADIUS_METERS, useGtfsQueries } from "@/data/gtfs/queries"
import { boundingBox } from "@/lib/distance"
import type { Stop } from "@/data/gtfs/types"

// `sql.test.mjs` runs the queries against the real database. This only covers
// what happens around them, like dropping rows with the wrong columns.
jest.mock("expo-sqlite", () => ({ useSQLiteContext: jest.fn() }))

function makeDb() {
  const db = { getAllAsync: jest.fn(), getFirstAsync: jest.fn() }
  jest.requireMock("expo-sqlite").useSQLiteContext.mockReturnValue(db)
  return db
}

function stop(overrides: Partial<Stop> = {}): Stop {
  return {
    stop_id: "1",
    stop_code: "100",
    stop_name: "Ala Moana Center",
    lat: 21.29,
    lon: -157.84,
    ...overrides,
  }
}

describe("useGtfsQueries.nearby", () => {
  it("sorts results by distance from the given center", async () => {
    const db = makeDb()
    const near = stop({ stop_id: "near", lat: 21.3, lon: -157.85 })
    const far = stop({ stop_id: "far", lat: 21.31, lon: -157.85 })
    db.getAllAsync.mockResolvedValue([far, near])

    const { result } = await renderHook(() => useGtfsQueries())
    const rows = await result.current.nearby({ lat: 21.3, lon: -157.85 })

    expect(rows.map(r => r.stop_id)).toEqual(["near", "far"])
    expect(rows[0]?.meters).toBeLessThan(Number(rows[1]?.meters))
  })

  it("leaves out the corners of the box, which are too far away", async () => {
    const db = makeDb()
    const center = { lat: 21.3, lon: -157.85 }
    const box = boundingBox(center, NEARBY_RADIUS_METERS)
    db.getAllAsync.mockResolvedValue([
      stop({ stop_id: "edge", lat: center.lat, lon: box.minLon + 0.0001 }),
      stop({ stop_id: "corner", lat: box.maxLat, lon: box.maxLon }),
    ])

    const { result } = await renderHook(() => useGtfsQueries())
    const rows = await result.current.nearby(center)

    expect(rows.map(r => r.stop_id)).toEqual(["edge"])
  })

  it("passes the computed bounding box to the query", async () => {
    const db = makeDb()
    db.getAllAsync.mockResolvedValue([])
    const center = { lat: 21.3, lon: -157.85 }
    const box = boundingBox(center, 1500)

    const { result } = await renderHook(() => useGtfsQueries())
    await result.current.nearby(center)

    expect(db.getAllAsync).toHaveBeenCalledWith(
      expect.any(String),
      box.minLat,
      box.maxLat,
      box.minLon,
      box.maxLon,
    )
  })

  it("returns an empty list when the bounding box catches nothing", async () => {
    const db = makeDb()
    db.getAllAsync.mockResolvedValue([])

    const { result } = await renderHook(() => useGtfsQueries())
    const rows = await result.current.nearby({ lat: 21.3, lon: -157.85 })

    expect(rows).toEqual([])
  })

  it("filters out a row that does not match the Stop shape", async () => {
    const db = makeDb()
    db.getAllAsync.mockResolvedValue([
      stop(),
      { stop_id: "bad" /* missing fields */ },
    ])

    const { result } = await renderHook(() => useGtfsQueries())
    const rows = await result.current.nearby({ lat: 21.29, lon: -157.84 })

    expect(rows.map(r => r.stop_id)).toEqual(["1"])
  })
})

describe("useGtfsQueries.searchByName", () => {
  it("returns an empty list for empty input without querying the database", async () => {
    const db = makeDb()

    const { result } = await renderHook(() => useGtfsQueries())
    const rows = await result.current.searchByName("")

    expect(rows).toEqual([])
    expect(db.getAllAsync).not.toHaveBeenCalled()
  })

  it("returns an empty list for input that reduces to nothing", async () => {
    const db = makeDb()

    const { result } = await renderHook(() => useGtfsQueries())
    const rows = await result.current.searchByName("***")

    expect(rows).toEqual([])
    expect(db.getAllAsync).not.toHaveBeenCalled()
  })

  it("binds the escaped match text, not the raw query", async () => {
    const db = makeDb()
    db.getAllAsync.mockResolvedValue([stop()])

    const { result } = await renderHook(() => useGtfsQueries())
    await result.current.searchByName("ala moana")

    expect(db.getAllAsync).toHaveBeenCalledWith(
      expect.any(String),
      '"ala"* AND "moana"*',
      30,
    )
  })

  it("returns an empty list for a query matching nothing", async () => {
    const db = makeDb()
    db.getAllAsync.mockResolvedValue([])

    const { result } = await renderHook(() => useGtfsQueries())
    const rows = await result.current.searchByName("zzzznonexistent")

    expect(rows).toEqual([])
  })
})

describe("useGtfsQueries.searchRoutes", () => {
  it("returns an empty list for empty input without querying the database", async () => {
    const db = makeDb()

    const { result } = await renderHook(() => useGtfsQueries())
    const rows = await result.current.searchRoutes("  ")

    expect(rows).toEqual([])
    expect(db.getAllAsync).not.toHaveBeenCalled()
  })

  it("binds the escaped patterns, not the raw query", async () => {
    const db = makeDb()
    db.getAllAsync.mockResolvedValue([])

    const { result } = await renderHook(() => useGtfsQueries())
    await result.current.searchRoutes("100%")

    // Substring twice for the two LIKEs, then the unescaped text for the `=`
    // in the ORDER BY, then the prefix, then the limit.
    expect(db.getAllAsync).toHaveBeenCalledWith(
      expect.any(String),
      "%100\\%%",
      "%100\\%%",
      "100%",
      "100\\%%",
      30,
    )
  })

  it("filters out a row that is not a route", async () => {
    const db = makeDb()
    db.getAllAsync.mockResolvedValue([
      { route_id: "26", short_name: "40", long_name: "Honolulu-Makaha" },
      // A schema drift: `long_name` gone. The guard is what stands in for the
      // `as RouteSummary` this project does not write.
      { route_id: "81", short_name: "401" },
    ])

    const { result } = await renderHook(() => useGtfsQueries())
    const rows = await result.current.searchRoutes("40")

    expect(rows.map(route => route.route_id)).toEqual(["26"])
  })
})

describe("useGtfsQueries.searchByCode", () => {
  it("trims the code before binding it", async () => {
    const db = makeDb()
    db.getFirstAsync.mockResolvedValue(stop())

    const { result } = await renderHook(() => useGtfsQueries())
    await result.current.searchByCode("  100  ")

    expect(db.getFirstAsync).toHaveBeenCalledWith(expect.any(String), "100")
  })

  it("returns null when no stop matches", async () => {
    const db = makeDb()
    db.getFirstAsync.mockResolvedValue(null)

    const { result } = await renderHook(() => useGtfsQueries())
    const row = await result.current.searchByCode("nope")

    expect(row).toBeNull()
  })
})

describe("useGtfsQueries.stopsByIds", () => {
  it("returns an empty list without querying for an empty id list", async () => {
    const db = makeDb()

    const { result } = await renderHook(() => useGtfsQueries())
    const rows = await result.current.stopsByIds([])

    expect(rows).toEqual([])
    expect(db.getAllAsync).not.toHaveBeenCalled()
  })

  it("resolves whichever ids still exist, silently dropping the rest", async () => {
    const db = makeDb()
    // A favorite whose stop_id no longer exists after a feed rebuild: only
    // one of the two requested ids comes back.
    db.getAllAsync.mockResolvedValue([stop({ stop_id: "still-here" })])

    const { result } = await renderHook(() => useGtfsQueries())
    const rows = await result.current.stopsByIds(["still-here", "gone"])

    expect(rows.map(r => r.stop_id)).toEqual(["still-here"])
    expect(db.getAllAsync).toHaveBeenCalledWith(
      expect.any(String),
      "still-here",
      "gone",
    )
  })
})

describe("useGtfsQueries.routesForStops", () => {
  it("groups one result set back onto the stops that were asked for", async () => {
    const db = makeDb()
    db.getAllAsync.mockResolvedValue([
      {
        stop_id: "stop-a",
        route_id: "A",
        short_name: "1",
        long_name: "Route 1",
      },
      {
        stop_id: "stop-a",
        route_id: "B",
        short_name: "2",
        long_name: "Route 2",
      },
    ])

    const { result } = await renderHook(() => useGtfsQueries())
    const routes = await result.current.routesForStops(["stop-a", "stop-b"])

    expect(routes.get("stop-a")).toEqual([
      { route_id: "A", short_name: "1", long_name: "Route 1" },
      { route_id: "B", short_name: "2", long_name: "Route 2" },
    ])
    // Asked for, nothing came back: known to have no routes, not unknown.
    expect(routes.get("stop-b")).toEqual([])
  })

  it("asks once for the whole list rather than once per stop", async () => {
    const db = makeDb()
    db.getAllAsync.mockResolvedValue([])

    const { result } = await renderHook(() => useGtfsQueries())
    await result.current.routesForStops(["stop-a", "stop-b", "stop-c"])

    expect(db.getAllAsync).toHaveBeenCalledTimes(1)
    expect(db.getAllAsync).toHaveBeenCalledWith(
      expect.any(String),
      "stop-a",
      "stop-b",
      "stop-c",
    )
  })

  it("returns an empty map without querying for an empty id list", async () => {
    const db = makeDb()

    const { result } = await renderHook(() => useGtfsQueries())
    const routes = await result.current.routesForStops([])

    expect(routes.size).toBe(0)
    expect(db.getAllAsync).not.toHaveBeenCalled()
  })

  it("filters out a row that does not match the RouteSummary shape", async () => {
    const db = makeDb()
    db.getAllAsync.mockResolvedValue([
      { stop_id: "stop-a", route_id: "A" /* missing short_name/long_name */ },
    ])

    const { result } = await renderHook(() => useGtfsQueries())
    const routes = await result.current.routesForStops(["stop-a"])

    expect(routes.get("stop-a")).toEqual([])
  })

  it("filters out a row with no stop to group it under", async () => {
    const db = makeDb()
    db.getAllAsync.mockResolvedValue([
      { route_id: "A", short_name: "1", long_name: "Route 1" /* no stop_id */ },
    ])

    const { result } = await renderHook(() => useGtfsQueries())
    const routes = await result.current.routesForStops(["stop-a"])

    expect(routes.get("stop-a")).toEqual([])
  })
})

describe("useGtfsQueries.feedEndDate", () => {
  it("returns the date the meta row carries", async () => {
    const db = makeDb()
    db.getFirstAsync.mockResolvedValue({ feed_end_date: "20260822" })

    const { result } = await renderHook(() => useGtfsQueries())

    expect(await result.current.feedEndDate()).toBe("20260822")
  })

  it("returns null when the build wrote no end date", async () => {
    // SQL NULL is a legitimate value here, not a failed guard.
    const db = makeDb()
    db.getFirstAsync.mockResolvedValue({ feed_end_date: null })

    const { result } = await renderHook(() => useGtfsQueries())

    expect(await result.current.feedEndDate()).toBeNull()
  })

  it("returns null when there is no meta row at all", async () => {
    const db = makeDb()
    db.getFirstAsync.mockResolvedValue(null)

    const { result } = await renderHook(() => useGtfsQueries())

    expect(await result.current.feedEndDate()).toBeNull()
  })

  it("returns null rather than a number when the column holds the wrong type", async () => {
    const db = makeDb()
    db.getFirstAsync.mockResolvedValue({ feed_end_date: 20260822 })

    const { result } = await renderHook(() => useGtfsQueries())

    expect(await result.current.feedEndDate()).toBeNull()
  })
})

describe("useGtfsQueries.routeDirections", () => {
  const runRows = [
    { ...stop({ stop_id: "1" }), direction_id: "0", seq: 0 },
    { ...stop({ stop_id: "2" }), direction_id: "0", seq: 1 },
    { ...stop({ stop_id: "3" }), direction_id: "1", seq: 0 },
  ]

  it("carries the shape each direction is drawn with", async () => {
    const db = makeDb()
    db.getAllAsync
      .mockResolvedValueOnce(runRows)
      .mockResolvedValueOnce([
        { direction_id: "0", shape_id: "s-out" },
        { direction_id: "1", shape_id: "s-back" },
      ])
      .mockResolvedValueOnce([])

    const { result } = await renderHook(() => useGtfsQueries())
    const directions = await result.current.routeDirections("1")

    expect(directions.map(d => d.shapeId)).toEqual(["s-out", "s-back"])
  })

  /**
   * The live vehicle feed carries a headsign and no direction, so this list is
   * the only thing that says which way a bus is running. A direction is signed
   * several ways — route 2's direction 1 has five — so the whole set comes
   * back, not the first one.
   */
  it("carries every headsign each direction is signed with", async () => {
    const db = makeDb()
    db.getAllAsync
      .mockResolvedValueOnce(runRows)
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([
        { direction_id: "0", headsign: "KALIHI TRANSIT CENTER" },
        { direction_id: "1", headsign: "WAIKIKI - KAPIOLANI CC" },
        { direction_id: "1", headsign: "ALAPAI TRANSIT CENTER" },
      ])

    const { result } = await renderHook(() => useGtfsQueries())
    const directions = await result.current.routeDirections("1")

    expect(directions[0]?.headsigns).toEqual(["KALIHI TRANSIT CENTER"])
    expect(directions[1]?.headsigns).toEqual([
      "WAIKIKI - KAPIOLANI CC",
      "ALAPAI TRANSIT CENTER",
    ])
  })

  /**
   * Empty reads as "cannot tell which way this bus is going", which the map
   * must render as showing every bus rather than none.
   */
  it("reports no headsigns rather than failing when the feed signed none", async () => {
    const db = makeDb()
    db.getAllAsync
      .mockResolvedValueOnce(runRows)
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([])

    const { result } = await renderHook(() => useGtfsQueries())
    const directions = await result.current.routeDirections("1")

    expect(directions[0]?.headsigns).toEqual([])
  })

  it("drops a headsign row whose columns are the wrong type", async () => {
    const db = makeDb()
    db.getAllAsync
      .mockResolvedValueOnce(runRows)
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([
        { direction_id: "0", headsign: 12345 },
        { direction_id: "0", headsign: "WAIKIKI" },
      ])

    const { result } = await renderHook(() => useGtfsQueries())
    const directions = await result.current.routeDirections("1")

    expect(directions[0]?.headsigns).toEqual(["WAIKIKI"])
  })

  /**
   * A direction the feed gave no shape draws no line. It must not fall back to
   * joining its stops up: measured across 236 route/directions, that line is
   * 1.3 km wrong at p90 and draws through Kāneʻohe Bay on the express runs.
   */
  it("reports no shape rather than an empty one when the feed carries none", async () => {
    const db = makeDb()
    db.getAllAsync
      .mockResolvedValueOnce(runRows)
      .mockResolvedValueOnce([{ direction_id: "0", shape_id: "s-out" }])
      .mockResolvedValueOnce([])

    const { result } = await renderHook(() => useGtfsQueries())
    const directions = await result.current.routeDirections("1")

    expect(directions[1]?.shapeId).toBeNull()
  })

  it("keeps each direction in the order the feed serves it", async () => {
    const db = makeDb()
    db.getAllAsync
      .mockResolvedValueOnce(runRows)
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([])

    const { result } = await renderHook(() => useGtfsQueries())
    const directions = await result.current.routeDirections("1")

    expect(directions[0]?.stops.map(s => s.stop_id)).toEqual(["1", "2"])
    expect(directions[1]?.stops.map(s => s.stop_id)).toEqual(["3"])
  })

  it("drops a shape row whose columns are the wrong type", async () => {
    const db = makeDb()
    db.getAllAsync
      .mockResolvedValueOnce(runRows)
      .mockResolvedValueOnce([{ direction_id: "0", shape_id: 12345 }])
      .mockResolvedValueOnce([])

    const { result } = await renderHook(() => useGtfsQueries())
    const directions = await result.current.routeDirections("1")

    expect(directions[0]?.shapeId).toBeNull()
  })
})

describe("useGtfsQueries.shapeById", () => {
  it("decodes the stored polyline into points", async () => {
    const db = makeDb()
    db.getFirstAsync.mockResolvedValue({ polyline: "_p~iF~ps|U_ulLnnqC" })

    const { result } = await renderHook(() => useGtfsQueries())

    expect(await result.current.shapeById("s-out")).toEqual([
      { lat: 38.5, lon: -120.2 },
      { lat: 40.7, lon: -120.95 },
    ])
  })

  it("returns null when the asset does not carry that shape", async () => {
    const db = makeDb()
    db.getFirstAsync.mockResolvedValue(null)

    const { result } = await renderHook(() => useGtfsQueries())

    expect(await result.current.shapeById("missing")).toBeNull()
  })

  it("returns null rather than decoding a column of the wrong type", async () => {
    const db = makeDb()
    db.getFirstAsync.mockResolvedValue({ polyline: 42 })

    const { result } = await renderHook(() => useGtfsQueries())

    expect(await result.current.shapeById("s-out")).toBeNull()
  })
})
