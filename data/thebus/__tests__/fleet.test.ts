import {
  SILENT_AFTER_MS,
  busFor,
  reportingVehicles,
  sameRoute,
  silentFor,
} from "@/data/thebus/fleet"
import { SERVER_TIME, aFleet, aVehicle, anArrival } from "@/testing/thebus"

const receivedAt = new Date("2026-08-02T21:43:02Z")
const secondsLater = (seconds: number) =>
  new Date(receivedAt.getTime() + seconds * 1000)

describe("silentFor", () => {
  const bus = aVehicle({
    lastMessage: new Date(SERVER_TIME.getTime() - 20_000),
  })

  it("counts from the last message, and keeps counting after the fetch", () => {
    const fleet = { ...aFleet(bus), receivedAt }
    expect(silentFor(bus, fleet, receivedAt)).toBe(20_000)
    expect(silentFor(bus, fleet, secondsLater(30))).toBe(50_000)
  })

  it("doesn't care if the phone's clock is wrong", () => {
    const wrong = new Date("2020-01-01T00:00:00Z")
    const fleet = { ...aFleet(bus), receivedAt: wrong }
    expect(silentFor(bus, fleet, wrong)).toBe(20_000)
  })

  it("is never negative", () => {
    const early = aVehicle({
      lastMessage: new Date(SERVER_TIME.getTime() + 5_000),
    })
    const fleet = { ...aFleet(early), receivedAt }
    expect(silentFor(early, fleet, receivedAt)).toBe(0)
  })
})

it("leaves out buses that stopped reporting", () => {
  const reporting = aVehicle({ number: "1" })
  const silent = aVehicle({
    number: "2",
    lastMessage: new Date(SERVER_TIME.getTime() - SILENT_AFTER_MS - 1000),
  })
  expect(reportingVehicles(aFleet(reporting, silent))).toEqual([reporting])
})

it("compares routes without caring about case, but never matches blanks", () => {
  expect(sameRoute("W1 ", "w1")).toBe(true)
  expect(sameRoute("1", "11")).toBe(false)
  expect(sameRoute(null, null)).toBe(false)
})

describe("busFor", () => {
  const arrival = anArrival({ tripId: "t2", vehicle: "252", route: "32" })

  it("finds the bus on the trip", () => {
    const bus = aVehicle({ number: "900", tripId: "t2" })
    expect(busFor(arrival, [aVehicle({ number: "1" }), bus])).toBe(bus)
  })

  it("finds a bus that is still finishing an earlier trip", () => {
    const bus = aVehicle({ number: "252", tripId: "t1" })
    expect(busFor(arrival, [bus])).toBe(bus)
  })

  it("doesn't accept a bus that is serving another route", () => {
    const bus = aVehicle({ number: "252", tripId: "t2", route: "13" })
    expect(busFor(arrival, [bus])).toBeNull()
  })
})
