import { act, cleanup, fireEvent, screen } from "@testing-library/react-native"
import type { Arrival } from "@/data/thebus"
import { NOTICES } from "@/features/arrivals/notices"
import { aRoute, aStop, queries } from "@/testing/gtfs"
import { renderScreen } from "@/testing/screen"
import {
  SERVER_TIME,
  UNREACHABLE,
  aBoard,
  anArrival,
  fakeClient,
  ok,
} from "@/testing/thebus"
import { StopCard, type StopCardProps } from "../StopCard"

jest.mock("@/data/gtfs/queries")

const STOP = aStop("596", { stop_name: "KING ST + BISHOP ST" })

let client: ReturnType<typeof fakeClient>
const answer = (...arrivals: Arrival[]) =>
  client.arrivals.mockResolvedValue(ok(aBoard(...arrivals)))

const show = (props: Partial<StopCardProps> = {}) =>
  renderScreen(
    <StopCard
      stop={STOP}
      meters={120}
      client={client}
      route={null}
      onBack={() => {}}
      onPressRoute={() => {}}
      selectedTripId={null}
      awaitedTripId={null}
      missingTripId={null}
      {...props}
    />,
  )
const wait = (minutes: number) =>
  act(async () => {
    jest.advanceTimersByTime(minutes * 60_000)
  })

beforeEach(() => {
  jest.useFakeTimers({ now: SERVER_TIME })
  client = fakeClient()
})
afterEach(async () => {
  // Before real timers return, or a mounted card would keep polling.
  await cleanup()
  jest.useRealTimers()
})

it("says why nothing is due at a stop that lost its service", async () => {
  answer()
  await show({ stop: aStop("596", { last_service: "20200101" }) })
  screen.getByText("No service since 1 January 2020.")
  expect(screen.queryByText(NOTICES.emptyHint)).toBeNull()
})

it("shows the stop and its arrivals by direction", async () => {
  answer(
    anArrival({ tripId: "1", headsign: "WAIKIKI" }),
    anArrival({ tripId: "2", headsign: "KALIHI", direction: "Eastbound" }),
  )
  await show()
  screen.getByText("KING ST + BISHOP ST")
  screen.getByText("Stop 596")
  screen.getByText("120 m")
  screen.getByText("Buses traveling westbound")
  screen.getByText("Buses traveling eastbound")
  screen.getByText("WAIKIKI")
  screen.getByText("KALIHI")
})

it("tells no buses apart from no connection", async () => {
  await show()
  screen.getByText(NOTICES.empty)
  await cleanup()

  client.arrivals.mockResolvedValue(UNREACHABLE)
  await show()
  screen.getByText("Could not reach the bus service.")
  expect(screen.queryByText(NOTICES.empty)).toBeNull()
  answer(anArrival())
  await fireEvent.press(screen.getByText("Try again"))
  screen.getByText("WAIKIKI")
})

it("keeps the times it has when an update fails", async () => {
  answer(anArrival())
  await show()
  client.arrivals.mockResolvedValue(UNREACHABLE)
  await wait(1)
  screen.getByText("WAIKIKI")
  screen.getByText(/Could not reach the bus service/)
})

it.each([
  ["Back to nearby stops", null],
  ["Back to Route 2", aRoute("2")],
])("goes %s", async (label, route) => {
  const onBack = jest.fn()
  await show({ onBack, route })
  await fireEvent.press(screen.getByLabelText(label))
  expect(onBack).toHaveBeenCalledTimes(1)
})

it("opens the routes that stop here", async () => {
  const onPressRoute = jest.fn()
  queries.routesForStops.mockResolvedValue(new Map([["596", [aRoute("2")]]]))
  await show({ onPressRoute })
  await fireEvent.press(screen.getByLabelText("Route 2"))
  expect(onPressRoute).toHaveBeenCalledWith(aRoute("2"))
})

it("stars and unstars the stop", async () => {
  await show()
  const star = () => screen.getByLabelText(/KING ST \+ BISHOP ST .*favorites/)
  const before = star().props.accessibilityLabel
  await fireEvent.press(star())
  expect(star().props.accessibilityLabel).not.toBe(before)
  await fireEvent.press(star())
  expect(star().props.accessibilityLabel).toBe(before)
})

describe("an awaited arrival", () => {
  const awaited = anArrival({ tripId: "wanted" })
  const other = anArrival({ tripId: "other" })

  it("is selected as soon as it is listed, and only once", async () => {
    answer(other)
    const onSelectArrival = jest.fn()
    await show({ onSelectArrival, awaitedTripId: "wanted" })
    expect(onSelectArrival).not.toHaveBeenCalled()
    answer(other, awaited)
    await wait(1)
    expect(onSelectArrival.mock.calls).toEqual([[awaited]])
    await wait(1)
    expect(onSelectArrival).toHaveBeenCalledTimes(1)
  })
})
