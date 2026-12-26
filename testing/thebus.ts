import type { TheBusClient } from "@/data/thebus"
import type {
  Arrival,
  ArrivalBoard,
  Fleet,
  Result,
  Vehicle,
} from "@/data/thebus/types"

/** The time in every reply below. 11:43 AM in Hawaii. */
export const SERVER_TIME = new Date("2026-08-02T21:43:00Z")

export const minutesLater = (minutes: number) =>
  new Date(SERVER_TIME.getTime() + minutes * 60_000)

export function anArrival(changes: Partial<Arrival> = {}): Arrival {
  return {
    id: `arrival-${changes.tripId ?? "1"}`,
    tripId: "trip-1",
    route: "32",
    headsign: "WAIKIKI",
    direction: "Westbound",
    arrivesAt: minutesLater(8),
    estimate: "live",
    vehicle: "252",
    shape: null,
    position: null,
    canceled: false,
    ...changes,
  }
}

export function aVehicle(changes: Partial<Vehicle> = {}): Vehicle {
  return {
    number: "252",
    tripId: `trip-${changes.number ?? "252"}`,
    route: "32",
    position: { lat: 21.31, lon: -157.85 },
    headsign: "WAIKIKI",
    adherence: 0,
    lastMessage: new Date(SERVER_TIME.getTime() - 20_000),
    ...changes,
  }
}

export function aBoard(...arrivals: Arrival[]): ArrivalBoard {
  return {
    stopCode: "5",
    serverTime: SERVER_TIME,
    receivedAt: new Date(),
    arrivals,
  }
}

export function aFleet(...vehicles: Vehicle[]): Fleet {
  return { serverTime: SERVER_TIME, receivedAt: new Date(), vehicles }
}

export const ok = <T>(data: T): Result<T> => ({ ok: true, data })

export const UNREACHABLE = {
  ok: false,
  failure: { kind: "unreachable" },
} satisfies Result<never>

/** Answers with an empty board and fleet until a test says otherwise. */
export function fakeClient() {
  const arrivals = jest.fn<
    ReturnType<TheBusClient["arrivals"]>,
    Parameters<TheBusClient["arrivals"]>
  >(async () => ok(aBoard()))
  const vehicles = jest.fn<
    ReturnType<TheBusClient["vehicles"]>,
    Parameters<TheBusClient["vehicles"]>
  >(async () => ok(aFleet()))
  return { arrivals, vehicles }
}
