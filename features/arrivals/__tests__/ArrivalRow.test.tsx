import { fireEvent, screen } from "@testing-library/react-native"
import { ActionSheetIOS } from "react-native"
import {
  ArrivalRow,
  type ArrivalRowProps,
} from "@/features/arrivals/ArrivalRow"
import { showOnMap } from "@/lib/showOnMap"
import { renderScreen } from "@/testing/screen"
import {
  SERVER_TIME,
  aVehicle,
  anArrival,
  minutesLater,
} from "@/testing/thebus"

jest.mock("@/lib/showOnMap", () => ({ showOnMap: jest.fn() }))

const show = (props: Partial<ArrivalRowProps> = {}) =>
  renderScreen(
    <ArrivalRow
      arrival={anArrival()}
      clock={{ now: SERVER_TIME, sentAt: SERVER_TIME }}
      stopId="596"
      vehicles={null}
      {...props}
    />,
  )

const row = () => screen.getByRole("button", { name: /Route 32 to WAIKIKI/ })

beforeEach(() => jest.clearAllMocks())

describe("the status", () => {
  it("says that a time comes from a bus's GPS, and which bus", async () => {
    await show()
    screen.getByText("8 min")
    screen.getByText("● Live · Bus 252")
  })

  it("says that a time is only scheduled", async () => {
    await show({ arrival: anArrival({ estimate: "scheduled", vehicle: null }) })
    screen.getByText("○ Scheduled · no GPS")
  })

  it("says when the map couldn't find the bus", async () => {
    await show({ busMissing: true })
    screen.getByText("○ Bus 252 stopped reporting")
  })

  it("isn't live any more when the time has passed on an old board", async () => {
    await show({ clock: { now: minutesLater(20), sentAt: SERVER_TIME } })
    screen.getByText("Was due")
    screen.getByText("○ No recent update")
  })

  it("marks a canceled trip", async () => {
    await show({ arrival: anArrival({ canceled: true }) })
    screen.getByText("Canceled")
  })
})

describe("a tap", () => {
  it("shows the bus on the map", async () => {
    await show({ vehicles: [aVehicle()] })
    await fireEvent.press(row())
    expect(showOnMap).toHaveBeenCalledWith({
      kind: "arrival",
      routeName: "32",
      headsign: "WAIKIKI",
      stopId: "596",
      tripId: "trip-1",
    })
  })

  it.each<[string, Partial<ArrivalRowProps>]>([
    ["the bus isn't reporting", { vehicles: [] }],
    ["no bus is assigned", { arrival: anArrival({ vehicle: null }) }],
    [
      "the time is scheduled",
      { arrival: anArrival({ estimate: "scheduled" }) },
    ],
    ["the stop is unknown", { stopId: null }],
  ])("only shows the route if %s", async (_, props) => {
    await show(props)
    await fireEvent.press(row())
    expect(showOnMap).toHaveBeenCalledWith(
      expect.objectContaining({ tripId: null }),
    )
  })

  it("selects the row instead, on the map's own card", async () => {
    const onSelect = jest.fn()
    await show({ onSelect, selected: true })
    expect(row()).toBeSelected()

    await fireEvent.press(row())
    expect(onSelect).toHaveBeenCalledWith(anArrival())
    expect(showOnMap).not.toHaveBeenCalled()
  })
})

it("offers both the bus and the route in its menu", async () => {
  const menu = jest
    .spyOn(ActionSheetIOS, "showActionSheetWithOptions")
    .mockImplementation(() => {})
  await show({ vehicles: [aVehicle()] })
  await fireEvent(row(), "longPress")
  expect(menu.mock.calls[0]?.[0].options).toEqual([
    "Show live bus on map",
    "Show route on map",
    "Cancel",
  ])
})
