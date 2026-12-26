import type { RouteDirection } from "@/data/gtfs/types"
import type { Arrival, Vehicle } from "@/data/thebus"
import { aDirection } from "@/testing/gtfs"
import {
  SERVER_TIME,
  aFleet,
  aVehicle,
  anArrival,
  minutesLater,
} from "@/testing/thebus"
import { busesToShow, countBuses } from "../buses"

const OUT = aDirection({ headsigns: ["WAIKIKI"] })
const BACK = aDirection({ headsigns: ["KALIHI"] })

function show(
  vehicles: Vehicle[],
  {
    arrival = null,
    direction = OUT,
    routeNumber = "32",
    minutes = 0,
  }: {
    arrival?: Arrival | null
    direction?: RouteDirection | null
    routeNumber?: string | null
    minutes?: number
  } = {},
) {
  // The phone's clock and the server's agree here.
  const fleet = { ...aFleet(...vehicles), receivedAt: SERVER_TIME }
  const { buses, arrivalBus } = busesToShow(fleet, minutesLater(minutes), {
    routeNumber,
    direction,
    directions: [OUT, BACK],
    arrival,
  })
  return {
    numbers: buses.map(({ vehicle }) => vehicle.number),
    arrivalBus: arrivalBus?.vehicle.number,
    buses,
  }
}

const reported = (secondsAgo: number) =>
  new Date(SERVER_TIME.getTime() - secondsAgo * 1000)

it("shows the buses on the route that go in the direction", () => {
  const { numbers } = show([
    aVehicle({ number: "1" }),
    aVehicle({ number: "2", route: "8" }),
    aVehicle({ number: "3", route: null }),
    aVehicle({ number: "4", headsign: "KALIHI" }),
    aVehicle({ number: "5", headsign: "SOMEWHERE NEW" }),
  ])
  expect(numbers).toEqual(["1", "5"])
})

it("shows both directions until it knows which one it is", () => {
  const vehicles = [
    aVehicle({ number: "1" }),
    aVehicle({ number: "2", headsign: "KALIHI" }),
  ]
  expect(show(vehicles, { direction: null }).numbers).toEqual(["1", "2"])
  expect(show(vehicles, { routeNumber: null }).numbers).toEqual([])
})

it("shows the freshest first, and says how long each was silent", () => {
  const { buses } = show([
    aVehicle({ number: "old", lastMessage: reported(120) }),
    aVehicle({ number: "new", lastMessage: reported(10) }),
  ])
  expect(buses.map(({ silentMs }) => silentMs)).toEqual([10_000, 120_000])
})

it("drops a bus that has been silent for too long, by today's clock", () => {
  const vehicles = [aVehicle({ lastMessage: reported(60) })]
  expect(show(vehicles).numbers).toEqual(["252"])
  expect(show(vehicles, { minutes: 3 }).numbers).toEqual(["252"])
  expect(show(vehicles, { minutes: 5 }).numbers).toEqual([])
})

it("doesn't let a clock from before the reply make a bus look newer", () => {
  const { buses } = show([aVehicle({ lastMessage: reported(60) })], {
    minutes: -1,
  })
  expect(buses[0]?.silentMs).toBe(60_000)
})

it("shows a bus that is listed twice once, where it was last seen", () => {
  const { buses } = show([
    aVehicle({ tripId: "old", lastMessage: reported(90) }),
    aVehicle({ tripId: "new", lastMessage: reported(30) }),
  ])
  expect(buses.map(({ vehicle }) => vehicle.tripId)).toEqual(["new"])
})

describe("the bus of an arrival", () => {
  it("is the one on that trip", () => {
    const vehicles = [
      aVehicle({ number: "1", tripId: "trip-1" }),
      aVehicle({ number: "2", tripId: "trip-2" }),
    ]
    const arrival = anArrival({ tripId: "trip-2", vehicle: "1" })
    expect(show(vehicles, { arrival }).arrivalBus).toBe("2")
  })

  it("is shown while it finishes a trip in the other direction", () => {
    const vehicles = [
      aVehicle({ number: "1" }),
      aVehicle({ number: "2", headsign: "KALIHI", tripId: "trip-0" }),
      aVehicle({ number: "3", headsign: "KALIHI" }),
    ]
    const arrival = anArrival({ tripId: "trip-9", vehicle: "2" })
    expect(show(vehicles, { arrival })).toMatchObject({
      numbers: ["1", "2"],
      arrivalBus: "2",
    })
  })

  it("isn't there if it stopped reporting", () => {
    const vehicles = [aVehicle({ lastMessage: reported(600) })]
    const arrival = anArrival({ vehicle: "252" })
    expect(show(vehicles, { arrival }).arrivalBus).toBeUndefined()
  })
})

describe("countBuses", () => {
  const count = (...adherences: (number | null)[]) =>
    countBuses(
      adherences.map((adherence, index) => ({
        vehicle: aVehicle({ number: `${index}`, adherence }),
        silentMs: 0,
      })),
    )

  it("counts the buses, and the late ones", () => {
    expect(count()).toBe("No buses running")
    expect(count(0)).toBe("1 bus")
    expect(count(0, 3, null)).toBe("3 buses")
    expect(count(0, -4, -5, -20)).toBe("4 buses · 2 late")
  })
})
