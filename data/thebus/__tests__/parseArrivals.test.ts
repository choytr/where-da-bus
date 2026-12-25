import { parseArrivals } from "@/data/thebus/parseArrivals"

import mixed from "./fixtures/arrivals-mixed.json"
import empty from "./fixtures/arrivals-empty.json"
import errorBadKey from "./fixtures/error-bad-key.json"
import errorMissingStop from "./fixtures/error-missing-stop.json"
import errorUnspecified from "./fixtures/error-unspecified.json"
import errorRouteBadKey from "./fixtures/error-route-bad-key.json"

const RECEIVED_AT = new Date("2026-08-02T08:35:41Z")
const parse = (body: unknown) => parseArrivals(body, RECEIVED_AT)

const board = () => {
  const result = parse(mixed)
  if (!result.ok) throw new Error("fixture should parse as a board")
  return result.data
}

describe("parseArrivals — a real board", () => {
  it("reads the stop and the server clock", () => {
    expect(board().stopCode).toBe("3165")
    expect(board().serverTime.toISOString()).toBe("2026-08-02T08:35:40.000Z")
  })

  it("keeps every arrival the response carried", () => {
    expect(board().arrivals).toHaveLength(25)
  })

  it("marks only the GPS-tracked arrivals live", () => {
    const live = board().arrivals.filter(a => a.estimate === "live")
    expect(live).toHaveLength(2)
    expect(live.map(a => a.vehicle)).toEqual(["871", "266"])
  })

  it('treats the undocumented estimated="2" as scheduled, not as live', () => {
    const scheduled = board().arrivals.filter(a => a.estimate === "scheduled")
    expect(scheduled).toHaveLength(23)
    expect(scheduled.every(a => a.vehicle === null)).toBe(true)
  })

  it('drops the "???" vehicle sentinel rather than passing it to a screen', () => {
    expect(board().arrivals.some(a => a.vehicle === "???")).toBe(false)
  })

  it('drops the "0"/"0" position sentinel, which is in the Gulf of Guinea', () => {
    const positions = board()
      .arrivals.map(a => a.position)
      .filter(p => p !== null)
    expect(positions).toHaveLength(2)
    for (const p of positions) {
      expect(p.lat).toBeGreaterThan(20)
      expect(p.lat).toBeLessThan(23)
      expect(p.lon).toBeLessThan(-157)
    }
  })

  it("gives every arrival a position exactly when it is live", () => {
    for (const a of board().arrivals) {
      expect(a.position !== null).toBe(a.estimate === "live")
    }
  })

  it("resolves times across midnight into ascending instants", () => {
    const times = board().arrivals.map(a => a.arrivesAt.getTime())
    expect(times).toEqual([...times].sort((x, y) => x - y))
    expect(times.at(0)).toBeDefined()
    expect(new Date(Number(times.at(0))).toISOString()).toBe(
      "2026-08-02T08:45:00.000Z",
    )
    expect(new Date(Number(times.at(-1))).toISOString()).toBe(
      "2026-08-02T20:53:00.000Z",
    )
  })

  it("keeps route names as strings, since not all of them are numbers", () => {
    expect(board().arrivals.map(a => a.route)).toContain("1L")
  })

  it("carries headsign and direction through unchanged", () => {
    const first = board().arrivals[0]
    expect(first?.direction).toBe("Westbound")
    expect(first?.headsign).toBe("KAHAUIKI KALIHI TRANSIT CNTR SKYLINE STN")
  })

  it("reports nothing as canceled in a normal response", () => {
    expect(board().arrivals.some(a => a.canceled)).toBe(false)
  })
})

describe("parseArrivals — an empty board is not an error", () => {
  it("parses a stop with no buses due as a successful, empty board", () => {
    const result = parse(empty)
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.data.arrivals).toEqual([])
    expect(result.data.stopCode).toBe("9999999")
    expect(result.data.serverTime.getTime()).not.toBeNaN()
  })
})

describe("parseArrivals — the last evening of a month", () => {
  it("parses a board whose timestamp and arrivals fall on a month end", () => {
    const result = parse({
      stop: "596",
      timestamp: "8/31/2026 10:35:40 PM",
      arrivals: [
        {
          id: "1",
          trip: "5333993",
          route: "1",
          headsign: "KALIHI TRANSIT CENTER",
          direction: "Westbound",
          date: "8/31/2026",
          stopTime: "10:41 PM",
          estimated: "1",
          vehicle: "252",
          latitude: "21.30397",
          longitude: "-157.8496",
          canceled: "0",
        },
        {
          id: "2",
          trip: "5333994",
          route: "1",
          headsign: "KALIHI TRANSIT CENTER",
          direction: "Westbound",
          date: "9/1/2026",
          stopTime: "12:11 AM",
          estimated: "2",
          vehicle: "???",
          latitude: "0",
          longitude: "0",
          canceled: "0",
        },
      ],
    })

    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.data.serverTime.toISOString()).toBe(
      "2026-09-01T08:35:40.000Z",
    )
    expect(result.data.arrivals.map(a => a.arrivesAt.toISOString())).toEqual([
      "2026-09-01T08:41:00.000Z",
      "2026-09-01T10:11:00.000Z",
    ])
  })
})

describe("parseArrivals — failures", () => {
  it("reports unauthorized for a rejected key", () => {
    const result = parse(errorBadKey)
    expect(result).toEqual({ ok: false, failure: { kind: "unauthorized" } })
  })

  it("reports unauthorized for the route endpoint's different wording", () => {
    const result = parse(errorRouteBadKey)
    expect(result).toEqual({ ok: false, failure: { kind: "unauthorized" } })
  })

  it("does not report unauthorized for a service outage", () => {
    for (const [fixture, message] of [
      [errorMissingStop, "Invalid or unspecified stop ID"],
      [errorUnspecified, "Unspecified API error"],
    ] as const) {
      const result = parse(fixture)
      expect(result.ok).toBe(false)
      if (result.ok) return
      expect(result.failure).toEqual({ kind: "api", message })
    }
  })

  it("calls a response with no arrivals key malformed rather than empty", () => {
    const result = parse({ stop: "45", timestamp: "8/1/2026 10:35:40 PM" })
    expect(result).toEqual({ ok: false, failure: { kind: "malformed" } })
  })

  it("rejects values that are not objects at all", () => {
    for (const junk of [null, undefined, "a string", 42, [], true]) {
      expect(parse(junk)).toEqual({ ok: false, failure: { kind: "malformed" } })
    }
  })

  it("rejects a board whose timestamp will not parse", () => {
    const result = parse({ stop: "45", timestamp: "yesterday", arrivals: [] })
    expect(result).toEqual({ ok: false, failure: { kind: "malformed" } })
  })

  it("skips an unreadable arrival rather than discarding the whole board", () => {
    const result = parse({
      stop: "45",
      timestamp: "8/1/2026 10:35:40 PM",
      arrivals: [
        {
          id: "1",
          trip: "t",
          route: "2",
          headsign: "H",
          direction: "Westbound",
          vehicle: "???",
          estimated: "2",
          stopTime: "10:45 PM",
          date: "8/1/2026",
          latitude: "0",
          longitude: "0",
          shape: "s",
          canceled: "0",
        },
        {
          id: "2",
          trip: "t",
          route: "2",
          headsign: "H",
          direction: "Westbound",
          vehicle: "???",
          estimated: "2",
          stopTime: "not a time",
          date: "8/1/2026",
          latitude: "0",
          longitude: "0",
          shape: "s",
          canceled: "0",
        },
        { id: "3" },
      ],
    })
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.data.arrivals).toHaveLength(1)
    expect(result.data.arrivals[0]?.id).toBe("1")
  })

  it('reads canceled="1" as canceled and "-1" as not', () => {
    const make = (canceled: string) => ({
      stop: "45",
      timestamp: "8/1/2026 10:35:40 PM",
      arrivals: [
        {
          id: "1",
          trip: "t",
          route: "2",
          headsign: "H",
          direction: "Westbound",
          vehicle: "???",
          estimated: "2",
          stopTime: "10:45 PM",
          date: "8/1/2026",
          latitude: "0",
          longitude: "0",
          shape: "s",
          canceled,
        },
      ],
    })
    const canceledOf = (raw: string) => {
      const r = parse(make(raw))
      if (!r.ok) throw new Error("should parse")
      return r.data.arrivals[0]?.canceled
    }
    expect(canceledOf("1")).toBe(true)
    expect(canceledOf("-1")).toBe(false)
    expect(canceledOf("0")).toBe(false)
  })
})

it("doesn't take rows it can't read for a stop without buses", () => {
  const board = { stop: "45", timestamp: "8/1/2026 10:35:40 PM" }
  const unreadable = [{ id: "1" }, "what"]
  expect(parse({ ...board, arrivals: unreadable })).toEqual({
    ok: false,
    failure: { kind: "malformed" },
  })
})
