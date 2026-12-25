import { readFileSync } from "node:fs"
import { join } from "node:path"
import { parseVehicles } from "@/data/thebus/parseVehicles"

const parse = (xml: string) => parseVehicles(xml, new Date())

const FLEET = readFileSync(join(__dirname, "fixtures/vehicles.xml"), "utf8")
const NOT_FOUND = readFileSync(
  join(__dirname, "fixtures/not-found.html"),
  "utf8",
)

function fleetOf(xml: string) {
  const result = parse(xml)
  if (!result.ok)
    throw new Error(`expected a fleet, got ${result.failure.kind}`)
  return result.data
}

describe("parseVehicles", () => {
  it("reads a bus’s fleet number, position and route", () => {
    const bus = fleetOf(FLEET).vehicles.find(v => v.number === "252")

    expect(bus).toMatchObject({
      number: "252",
      tripId: "5333993",
      route: "1",
      position: { lat: 21.30397, lon: -157.8496 },
      headsign: "KAHAUIKI KALIHI TRANSIT CNTR SKYLINE STN",
      adherence: 4,
    })
  })

  it("reads the server’s own clock, which is what a bus’s age is measured from", () => {
    expect(fleetOf(FLEET).serverTime.toISOString()).toBe(
      "2026-08-02T21:43:00.000Z",
    )
  })

  it("reads last_message as Hawaii time, not the device’s", () => {
    const bus = fleetOf(FLEET).vehicles.find(v => v.number === "252")

    expect(bus?.lastMessage.toISOString()).toBe("2026-08-02T21:42:40.000Z")
  })

  it("never carries a driver, on any bus", () => {
    for (const bus of fleetOf(FLEET).vehicles) {
      expect(Object.keys(bus)).not.toContain("driver")
      expect(JSON.stringify(bus)).not.toContain("48170")
    }
  })

  it("reads a negative adherence, because positive means early", () => {
    const bus = fleetOf(FLEET).vehicles.find(v => v.number === "197")

    expect(bus?.adherence).toBe(-3)
  })

  it("decodes an entity in a headsign", () => {
    const bus = fleetOf(FLEET).vehicles.find(v => v.number === "197")

    expect(bus?.headsign).toBe("KAPOLEI & MAKAKILO")
  })

  it('reads a route_short_name of "null" as no route at all', () => {
    const bus = fleetOf(FLEET).vehicles.find(v => v.number === "410")

    expect(bus?.route).toBeNull()
  })

  it("reads a self-closing trip element as no trip", () => {
    const bus = fleetOf(FLEET).vehicles.find(v => v.number === "410")

    expect(bus?.tripId).toBeNull()
  })

  it('reads a trip of "null_trip" as no trip', () => {
    const xml = FLEET.replace("<trip>5333993</trip>", "<trip>null_trip</trip>")
    const bus = fleetOf(xml).vehicles.find(v => v.number === "252")

    expect(bus?.tripId).toBeNull()
  })

  it("drops a bus carrying the zero-position sentinel", () => {
    expect(fleetOf(FLEET).vehicles.some(v => v.number === "333")).toBe(false)
  })

  it("drops a bus whose last_message cannot be read", () => {
    expect(fleetOf(FLEET).vehicles.some(v => v.number === "444")).toBe(false)
  })

  it("keeps a years-stale bus, leaving freshness to the one rule that owns it", () => {
    const bus = fleetOf(FLEET).vehicles.find(v => v.number === "801")

    expect(bus?.lastMessage.getUTCFullYear()).toBe(2022)
  })

  it("does not let one unreadable bus sink the rest", () => {
    expect(fleetOf(FLEET).vehicles.map(v => v.number)).toEqual([
      "252",
      "197",
      "410",
      "801",
    ])
  })

  it("reads a rejected key as unauthorized rather than as an api error", () => {
    const result = parse(
      '<?xml version="1.0"?><errorMessage>Invalid or unspecified API key</errorMessage>',
    )

    expect(result).toEqual({ ok: false, failure: { kind: "unauthorized" } })
  })

  it("keeps a parameter error distinct from a rejected key", () => {
    const result = parse(
      '<errorMessage>Could not find vehicle "9999"</errorMessage>',
    )

    expect(result).toEqual({
      ok: false,
      failure: { kind: "api", message: 'Could not find vehicle "9999"' },
    })
  })

  it("reads an HTML error page as malformed", () => {
    expect(parse(NOT_FOUND)).toEqual({
      ok: false,
      failure: { kind: "malformed" },
    })
  })

  it("reads an empty body as malformed", () => {
    expect(parse("")).toEqual({ ok: false, failure: { kind: "malformed" } })
  })

  it("reads a fleet with no readable timestamp as malformed", () => {
    const result = parse(
      "<vehicles><timestamp>whenever</timestamp><vehicle><number>1</number>" +
        "<latitude>21.3</latitude><longitude>-157.8</longitude>" +
        "<last_message>8/2/2026 11:42:40 AM</last_message></vehicle></vehicles>",
    )

    expect(result).toEqual({ ok: false, failure: { kind: "malformed" } })
  })

  it("reads an empty fleet as an empty fleet, not as a failure", () => {
    const fleet = fleetOf(
      "<vehicles><timestamp>8/2/2026 11:43:00 AM</timestamp></vehicles>",
    )

    expect(fleet.vehicles).toEqual([])
  })

  it("gives the same answer when parsed twice", () => {
    expect(fleetOf(FLEET).vehicles.length).toBe(fleetOf(FLEET).vehicles.length)
  })
})

it("doesn't take buses it can't read for no buses running", () => {
  const xml =
    "<vehicles><timestamp>8/1/2026 10:35:40 PM</timestamp>" +
    "<vehicle><number>252</number></vehicle></vehicles>"
  expect(parse(xml)).toEqual({ ok: false, failure: { kind: "malformed" } })
})
