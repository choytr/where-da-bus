import { test, describe } from "node:test"
import assert from "node:assert/strict"
import {
  parseCsv,
  deriveStopRoutes,
  deriveRouteStops,
  deriveRouteDirections,
  deriveLastService,
  newestScheduleStart,
  deriveRouteLists,
} from "../derive.mjs"

describe("parseCsv", () => {
  test("parses a header and rows into objects", () => {
    const rows = parseCsv("a,b\n1,2\n3,4\n")
    assert.deepEqual(rows, [
      { a: "1", b: "2" },
      { a: "3", b: "4" },
    ])
  })

  test("strips a UTF-8 BOM from the first header", () => {
    const rows = parseCsv("﻿stop_id,name\n5,LAGOON\n")
    assert.deepEqual(rows, [{ stop_id: "5", name: "LAGOON" }])
  })

  test("honours quoted fields containing commas", () => {
    const rows = parseCsv('a,b\n"x,y",z\n')
    assert.deepEqual(rows, [{ a: "x,y", b: "z" }])
  })

  test("ignores a trailing blank line", () => {
    assert.equal(parseCsv("a\n1\n\n").length, 1)
  })

  test("handles CRLF line endings", () => {
    const rows = parseCsv("a,b\r\n1,2\r\n3,4\r\n")
    assert.deepEqual(rows, [
      { a: "1", b: "2" },
      { a: "3", b: "4" },
    ])
  })

  test("preserves a newline embedded in a quoted field", () => {
    const rows = parseCsv('a,b\n"line1\nline2",z\n')
    assert.deepEqual(rows, [{ a: "line1\nline2", b: "z" }])
  })
})

describe("deriveStopRoutes", () => {
  const trips = [
    { trip_id: "t1", route_id: "8", direction_id: "0" },
    { trip_id: "t2", route_id: "8", direction_id: "0" },
    { trip_id: "t3", route_id: "20", direction_id: "0" },
  ]

  test("collapses many trips into distinct stop/route pairs", () => {
    const stopTimes = [
      { trip_id: "t1", stop_id: "5", stop_sequence: "1" },
      { trip_id: "t2", stop_id: "5", stop_sequence: "1" },
      { trip_id: "t3", stop_id: "5", stop_sequence: "1" },
    ]
    assert.deepEqual(deriveStopRoutes(stopTimes, trips), [
      { stop_id: "5", route_id: "20" },
      { stop_id: "5", route_id: "8" },
    ])
  })

  test("drops stop_times whose trip is unknown", () => {
    const stopTimes = [{ trip_id: "ghost", stop_id: "5", stop_sequence: "1" }]
    assert.deepEqual(deriveStopRoutes(stopTimes, trips), [])
  })

  test("round-trips ids containing spaces", () => {
    // GTFS allows spaces in ids, so a space can't separate them.
    const spacedTrips = [
      { trip_id: "t1", route_id: "RTE 8", direction_id: "0" },
    ]
    const stopTimes = [{ trip_id: "t1", stop_id: "STOP 5", stop_sequence: "1" }]
    assert.deepEqual(deriveStopRoutes(stopTimes, spacedTrips), [
      { stop_id: "STOP 5", route_id: "RTE 8" },
    ])
  })
})

describe("deriveRouteStops", () => {
  const trips = [
    { trip_id: "short", route_id: "8", direction_id: "0" },
    { trip_id: "long", route_id: "8", direction_id: "0" },
  ]

  test("picks the trip visiting the most stops as representative", () => {
    const stopTimes = [
      { trip_id: "short", stop_id: "5", stop_sequence: "1" },
      { trip_id: "long", stop_id: "5", stop_sequence: "1" },
      { trip_id: "long", stop_id: "6", stop_sequence: "2" },
      { trip_id: "long", stop_id: "7", stop_sequence: "3" },
    ]
    assert.deepEqual(deriveRouteStops(stopTimes, trips), [
      { route_id: "8", direction_id: "0", seq: 0, stop_id: "5" },
      { route_id: "8", direction_id: "0", seq: 1, stop_id: "6" },
      { route_id: "8", direction_id: "0", seq: 2, stop_id: "7" },
    ])
  })

  test("orders by stop_sequence numerically, not lexically", () => {
    const stopTimes = [
      { trip_id: "long", stop_id: "b", stop_sequence: "10" },
      { trip_id: "long", stop_id: "a", stop_sequence: "2" },
    ]
    const result = deriveRouteStops(stopTimes, trips)
    assert.deepEqual(
      result.map(r => r.stop_id),
      ["a", "b"],
    )
  })

  test("round-trips a route_id containing a space", () => {
    const spacedTrips = [
      { trip_id: "long", route_id: "RTE 8", direction_id: "0" },
    ]
    const stopTimes = [{ trip_id: "long", stop_id: "5", stop_sequence: "1" }]
    assert.deepEqual(deriveRouteStops(stopTimes, spacedTrips), [
      { route_id: "RTE 8", direction_id: "0", seq: 0, stop_id: "5" },
    ])
  })
})

describe("deriveRouteDirections", () => {
  test("collapses thousands of trips into distinct route/direction/headsign triples", () => {
    const trips = [
      {
        trip_id: "t1",
        route_id: "2",
        direction_id: "0",
        trip_headsign: "WAIKIKI",
      },
      {
        trip_id: "t2",
        route_id: "2",
        direction_id: "0",
        trip_headsign: "WAIKIKI",
      },
      {
        trip_id: "t3",
        route_id: "2",
        direction_id: "1",
        trip_headsign: "KALIHI",
      },
    ]
    assert.deepEqual(deriveRouteDirections(trips), [
      { route_id: "2", direction_id: "0", headsign: "WAIKIKI" },
      { route_id: "2", direction_id: "1", headsign: "KALIHI" },
    ])
  })

  test("keeps every headsign a direction is signed with", () => {
    const trips = [
      {
        trip_id: "t1",
        route_id: "2",
        direction_id: "1",
        trip_headsign: "ALAPAI TRANSIT CENTER",
      },
      {
        trip_id: "t2",
        route_id: "2",
        direction_id: "1",
        trip_headsign: "WAIKIKI - KAPIOLANI CC",
      },
      {
        trip_id: "t3",
        route_id: "2",
        direction_id: "1",
        trip_headsign: "WAIKIKI BEACH",
      },
    ]
    const rows = deriveRouteDirections(trips)
    assert.equal(rows.length, 3)
    assert.ok(rows.every(row => row.direction_id === "1"))
  })

  test("keeps a headsign that both directions share, since the ambiguity is the fact", () => {
    // Some buses that turn around early say the same both ways.
    const trips = [
      {
        trip_id: "t1",
        route_id: "14",
        direction_id: "0",
        trip_headsign: "WAIALAE AVENUE",
      },
      {
        trip_id: "t2",
        route_id: "14",
        direction_id: "1",
        trip_headsign: "WAIALAE AVENUE",
      },
    ]
    assert.deepEqual(deriveRouteDirections(trips), [
      { route_id: "14", direction_id: "0", headsign: "WAIALAE AVENUE" },
      { route_id: "14", direction_id: "1", headsign: "WAIALAE AVENUE" },
    ])
  })

  test("does not normalise the headsign, because the live join is exact equality", () => {
    const trips = [
      {
        trip_id: "t1",
        route_id: "2",
        direction_id: "0",
        trip_headsign: "KAHAUIKI  KALIHI ",
      },
    ]
    assert.equal(deriveRouteDirections(trips)[0].headsign, "KAHAUIKI  KALIHI ")
  })

  test("skips a trip carrying no direction or no headsign", () => {
    // GTFS allows both to be missing.
    const trips = [
      {
        trip_id: "t1",
        route_id: "2",
        direction_id: "",
        trip_headsign: "WAIKIKI",
      },
      { trip_id: "t2", route_id: "2", direction_id: "0", trip_headsign: "" },
      { trip_id: "t3", route_id: "2" },
    ]
    assert.deepEqual(deriveRouteDirections(trips), [])
  })

  test("round-trips ids and headsigns containing spaces", () => {
    const trips = [
      {
        trip_id: "t1",
        route_id: "RTE 8",
        direction_id: "0",
        trip_headsign: "ALA MOANA CENTER",
      },
    ]
    assert.deepEqual(deriveRouteDirections(trips), [
      { route_id: "RTE 8", direction_id: "0", headsign: "ALA MOANA CENTER" },
    ])
  })

  test("throws on a trips row missing route_id", () => {
    assert.throws(
      () =>
        deriveRouteDirections([
          {
            trip_id: "t1",
            route_id: "",
            direction_id: "0",
            trip_headsign: "X",
          },
        ]),
      { message: /trips\.txt row 0: missing required field "route_id"/ },
    )
  })
})

describe("required-field validation", () => {
  const trips = [{ trip_id: "t1", route_id: "8", direction_id: "0" }]

  test("deriveStopRoutes throws on a stop_times row missing trip_id", () => {
    const stopTimes = [{ trip_id: "", stop_id: "5", stop_sequence: "1" }]
    assert.throws(() => deriveStopRoutes(stopTimes, trips), {
      message: 'Invalid stop_times.txt row 0: missing required field "trip_id"',
    })
  })

  test("deriveStopRoutes throws on a stop_times row missing stop_id", () => {
    const stopTimes = [{ trip_id: "t1", stop_id: "", stop_sequence: "1" }]
    assert.throws(() => deriveStopRoutes(stopTimes, trips), {
      message: 'Invalid stop_times.txt row 0: missing required field "stop_id"',
    })
  })

  test("deriveStopRoutes reports the actual row index for a later malformed row", () => {
    const stopTimes = [
      { trip_id: "t1", stop_id: "5", stop_sequence: "1" },
      { trip_id: "t1", stop_id: "", stop_sequence: "2" },
    ]
    assert.throws(() => deriveStopRoutes(stopTimes, trips), {
      message: 'Invalid stop_times.txt row 1: missing required field "stop_id"',
    })
  })

  test("deriveStopRoutes throws on a trips row missing route_id", () => {
    const badTrips = [{ trip_id: "t1", route_id: "", direction_id: "0" }]
    const stopTimes = [{ trip_id: "t1", stop_id: "5", stop_sequence: "1" }]
    assert.throws(() => deriveStopRoutes(stopTimes, badTrips), {
      message: 'Invalid trips.txt row 0: missing required field "route_id"',
    })
  })

  test("deriveStopRoutes throws on a trips row missing trip_id", () => {
    const badTrips = [{ trip_id: "", route_id: "8", direction_id: "0" }]
    const stopTimes = [{ trip_id: "t1", stop_id: "5", stop_sequence: "1" }]
    assert.throws(() => deriveStopRoutes(stopTimes, badTrips), {
      message: 'Invalid trips.txt row 0: missing required field "trip_id"',
    })
  })

  test("deriveRouteStops throws on a missing stop_sequence", () => {
    const stopTimes = [{ trip_id: "t1", stop_id: "5", stop_sequence: "" }]
    assert.throws(() => deriveRouteStops(stopTimes, trips), {
      message:
        'Invalid stop_times.txt row 0: missing required field "stop_sequence"',
    })
  })

  test("deriveRouteStops throws on a non-numeric stop_sequence", () => {
    const stopTimes = [{ trip_id: "t1", stop_id: "5", stop_sequence: "abc" }]
    assert.throws(() => deriveRouteStops(stopTimes, trips), {
      message:
        'Invalid stop_times.txt row 0: field "stop_sequence" is "abc", not a number',
    })
  })
})

describe("the last service at a stop", () => {
  const weekdays = {
    monday: "1",
    tuesday: "1",
    wednesday: "1",
    thursday: "1",
    friday: "1",
    saturday: "0",
    sunday: "0",
  }
  // December 5, 2026 is a Saturday.
  const calendar = [
    {
      service_id: "old",
      start_date: "20260823",
      end_date: "20261205",
      ...weekdays,
    },
    {
      service_id: "new",
      start_date: "20261206",
      end_date: "20270306",
      ...weekdays,
    },
  ]
  const trips = ["old", "new"].map(id => ({
    trip_id: `${id} trip`,
    route_id: "2",
    service_id: id,
  }))
  const at = (stop_id, trip) => ({ stop_id, trip_id: `${trip} trip` })
  const lastService = (stopTimes, exceptions = []) =>
    Object.fromEntries(
      deriveLastService(stopTimes, trips, calendar, exceptions),
    )

  test("is the last day that a trip really runs, not the end of its schedule", () => {
    assert.deepEqual(
      lastService([at("55", "old"), at("54", "old"), at("54", "new")]),
      { 55: "20261204", 54: "20270305" },
    )
  })

  test("follows the exceptions to the calendar", () => {
    const exception = (date, exception_type) => ({
      service_id: "old",
      date,
      exception_type,
    })
    const stopTimes = [at("55", "old")]
    assert.deepEqual(lastService(stopTimes, [exception("20261204", "2")]), {
      55: "20261203",
    })
    assert.deepEqual(lastService(stopTimes, [exception("20261225", "1")]), {
      55: "20261225",
    })
  })

  test("finds the start of the newest schedule, also if there is only one", () => {
    assert.equal(newestScheduleStart(calendar), "20261206")
    assert.equal(newestScheduleStart(calendar.slice(0, 1)), "20260823")
  })
})

describe("the lists of a route in each schedule", () => {
  const calendar = [
    { service_id: "old", start_date: "20260823", end_date: "20261205" },
    { service_id: "new", start_date: "20261206", end_date: "20270306" },
  ]
  /** A trip of route 2 in direction 0, which stops at each of the stops. */
  const trip = (service_id, stops, changes = {}) => ({
    trip_id: `${service_id} ${stops}`,
    route_id: "2",
    direction_id: "0",
    shape_id: `line of ${service_id}`,
    service_id,
    stops,
    ...changes,
  })
  const lists = (trips, calendarRows = calendar) => {
    const stopTimes = trips.flatMap(({ trip_id, stops }) =>
      stops.map((stop_id, index) => ({
        trip_id,
        stop_id,
        stop_sequence: String(index + 1),
      })),
    )
    const { routeStops, routeShapes } = deriveRouteLists(
      stopTimes,
      trips,
      calendarRows,
    )
    return {
      stops: routeStops.map(row => [row.valid_from, row.seq, row.stop_id]),
      shapes: routeShapes.map(row => [row.valid_from, row.shape_id]),
    }
  }

  test("come from the longest trip of each, even if the old one is longer", () => {
    const trips = [
      trip("old", ["54", "55", "56"]),
      trip("new", ["54"]),
      trip("new", ["54", "56"]),
    ]
    assert.deepEqual(lists(trips), {
      stops: [
        ["", 0, "54"],
        ["", 1, "55"],
        ["", 2, "56"],
        ["20261206", 0, "54"],
        ["20261206", 1, "56"],
      ],
      shapes: [
        ["", "line of old"],
        ["20261206", "line of new"],
      ],
    })
  })

  test("have no start date if the direction is only in one of them", () => {
    for (const service of ["old", "new"]) {
      assert.deepEqual(lists([trip(service, ["54"])]), {
        stops: [["", 0, "54"]],
        shapes: [["", `line of ${service}`]],
      })
    }
  })

  test("have no start date if the feed has one schedule", () => {
    const trips = [trip("new", ["54"])]
    assert.deepEqual(lists(trips, calendar.slice(1)).stops, [["", 0, "54"]])
  })

  test("share a service that runs in both", () => {
    const both = {
      service_id: "both",
      start_date: "20260823",
      end_date: "20270306",
    }
    const newer = { ...calendar[1], end_date: "20270307" }
    const trips = [trip("both", ["54", "56"]), trip("new", ["54"])]
    assert.deepEqual(lists(trips, [both, newer]).stops, [
      ["", 0, "54"],
      ["", 1, "56"],
      ["20261206", 0, "54"],
      ["20261206", 1, "56"],
    ])
  })
})
