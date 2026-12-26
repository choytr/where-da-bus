import { act, cleanup, fireEvent, screen } from "@testing-library/react-native"
import * as Location from "expo-location"
import { router } from "expo-router"
import type { Arrival } from "@/data/thebus"
import { ArrivalsScreen } from "@/features/arrivals/ArrivalsScreen"
import { NOTICES } from "@/features/arrivals/notices"
import { ATTRIBUTION } from "@/lib/legal"
import { aRoute, aStop, queries } from "@/testing/gtfs"
import { permission, position } from "@/testing/location"
import { renderScreen } from "@/testing/screen"
import {
  SERVER_TIME,
  UNREACHABLE,
  aBoard,
  anArrival,
  fakeClient,
  minutesLater,
  ok,
} from "@/testing/thebus"

jest.mock("@/data/gtfs/queries")
jest.mock("expo-location")

const checkPermission = jest.mocked(Location.getForegroundPermissionsAsync)
const CANT_REACH = "Could not reach the bus service."

let client: ReturnType<typeof fakeClient>

const show = () =>
  renderScreen(<ArrivalsScreen stopCode="596" client={client} />)
const showBoard = (...arrivals: Arrival[]) => {
  client.arrivals.mockResolvedValue(ok(aBoard(...arrivals)))
  return show()
}
const wait = (minutes: number) =>
  act(async () => {
    jest.advanceTimersByTime(minutes * 60_000)
  })

beforeEach(() => {
  jest.useFakeTimers({ now: SERVER_TIME })
  client = fakeClient()
  checkPermission.mockResolvedValue(permission("denied"))
  queries.searchByCode.mockResolvedValue(
    aStop("596", { stop_name: "KING ST + BISHOP ST" }),
  )
})

afterEach(async () => {
  // Before real timers return, or a mounted screen would keep polling.
  await cleanup()
  jest.useRealTimers()
})

it("shows the stop, how old the times are, and the attribution", async () => {
  await showBoard(anArrival())
  screen.getByText("KING ST + BISHOP ST")
  screen.getByText("Stop 596")
  screen.getByText("Updated just now")
  screen.getByText(ATTRIBUTION)
})

it("says so if the stop isn't in the bundled data", async () => {
  queries.searchByCode.mockResolvedValue(null)
  await showBoard(anArrival())
  screen.getByText(NOTICES.unknownStop)
})

it("says why nothing is due at a stop that lost its service", async () => {
  queries.searchByCode.mockResolvedValue(
    aStop("596", { last_service: "20200101" }),
  )
  await showBoard()
  screen.getByText("No service since 1 January 2020.")
  screen.getByText(NOTICES.empty)
  expect(screen.queryByText(NOTICES.emptyHint)).toBeNull()
})

it("lists arrivals by direction, starting with the soonest", async () => {
  await showBoard(
    anArrival({ tripId: "a", direction: "Westbound" }),
    anArrival({ tripId: "b", direction: "Eastbound" }),
    anArrival({ tripId: "c", direction: "Westbound" }),
  )
  expect(
    screen.getAllByText(/Buses traveling/).map(heading => heading.children),
  ).toEqual([["Buses traveling westbound"], ["Buses traveling eastbound"]])
  expect(screen.getAllByText("WAIKIKI")).toHaveLength(3)
})

it("counts down by TheBus's clock, not the phone's", async () => {
  jest.setSystemTime(new Date("2020-01-01T00:00:00Z"))
  await showBoard(anArrival({ arrivesAt: minutesLater(5) }))
  screen.getByText("5 min")
  screen.getByText("11:48 AM")
})

describe("no buses and no answer are different", () => {
  it("says that no buses are due", async () => {
    await showBoard()
    screen.getByText(NOTICES.empty)
    expect(screen.queryByText(CANT_REACH)).toBeNull()
  })

  it.each([
    [CANT_REACH, UNREACHABLE.failure],
    [
      "Your API key was rejected. Check it in Settings.",
      { kind: "unauthorized" } as const,
    ],
    [
      "The bus service sent a reply this app could not read.",
      { kind: "malformed" } as const,
    ],
    ["Stop is closed", { kind: "api", message: "Stop is closed" } as const],
  ])("says %s", async (text, failure) => {
    client.arrivals.mockResolvedValue({ ok: false, failure })
    await show()
    screen.getByText(text)
    expect(screen.queryByText(NOTICES.empty)).toBeNull()
  })
})

it("shows that it is trying again", async () => {
  client.arrivals.mockResolvedValueOnce(UNREACHABLE)
  client.arrivals.mockReturnValueOnce(new Promise(() => {}))
  await show()

  await fireEvent.press(screen.getByText("Try again"))
  screen.getByText(NOTICES.loading)
  expect(screen.queryByText(CANT_REACH)).toBeNull()
})

it("keeps the last times when an update fails, and says so", async () => {
  await showBoard(anArrival({ arrivesAt: minutesLater(5) }))
  client.arrivals.mockResolvedValue(UNREACHABLE)
  await wait(1)

  screen.getByText("4 min")
  screen.getByText("Updated 1 min ago")
  screen.getByText(`${CANT_REACH} ${NOTICES.stale}`)

  await wait(6)
  screen.getByText("Was due")
})

describe("the routes and the distance", () => {
  it("opens a route from its chip", async () => {
    queries.routesForStops.mockResolvedValue(new Map([["596", [aRoute("32")]]]))
    await showBoard(anArrival())
    await fireEvent.press(screen.getByRole("button", { name: "Route 32" }))
    expect(router.push).toHaveBeenCalledWith("/route/id-for-32")
  })

  it("shows the distance if location is already allowed", async () => {
    checkPermission.mockResolvedValue(permission("granted"))
    jest
      .mocked(Location.getCurrentPositionAsync)
      .mockResolvedValue(position({ lat: 21.311, lon: -157.86 }))
    await showBoard(anArrival())
    screen.getByText("111 m")
  })

  it("never asks for permission", async () => {
    await showBoard(anArrival())
    expect(checkPermission).toHaveBeenCalled()
    expect(Location.requestForegroundPermissionsAsync).not.toHaveBeenCalled()
  })
})
