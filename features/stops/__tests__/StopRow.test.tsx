import { fireEvent, screen } from "@testing-library/react-native"
import { StopRow, type StopRowProps } from "@/features/stops/StopRow"
import { showOnMap } from "@/lib/showOnMap"
import { SKYLINE, aRoute, aStop } from "@/testing/gtfs"
import { mockRowMenu } from "@/testing/rowMenu"
import { renderScreen } from "@/testing/screen"

jest.mock("@/lib/showOnMap", () => ({ showOnMap: jest.fn() }))

const stop = aStop("5", { stop_code: "901", stop_name: "LAGOON DR" })
const onPress = jest.fn()
const onPressRoute = jest.fn()
const onToggleStar = jest.fn()

const show = (props: Partial<StopRowProps> = {}) =>
  renderScreen(
    <StopRow
      stop={stop}
      routes={[]}
      starred={false}
      onToggleStar={onToggleStar}
      onPress={onPress}
      onPressRoute={onPressRoute}
      {...props}
    />,
  )

const row = () =>
  screen.getByRole("button", { name: "Arrivals at LAGOON DR, stop 901" })

beforeEach(() => jest.clearAllMocks())

it("opens the stop, by touch and with VoiceOver", async () => {
  await show()
  await fireEvent.press(screen.getByText("Stop 901"))
  await fireEvent(row(), "accessibilityTap")
  expect(onPress).toHaveBeenCalledTimes(2)
})

it("shows the distance only if it is known", async () => {
  await show({ meters: 1240 })
  screen.getByText("1.2 km")
  await show()
  expect(screen.queryByText(/ km$| m$/)).toBeNull()
})

it("opens a route from its chip, apart from the row", async () => {
  await show({ routes: [aRoute("32"), SKYLINE] })
  screen.getByRole("button", { name: "SKYLINE" })
  await fireEvent.press(screen.getByRole("button", { name: "Route 32" }))
  expect(onPressRoute).toHaveBeenCalledWith(aRoute("32"))
  expect(onPress).not.toHaveBeenCalled()
})

it("stars and unstars the stop", async () => {
  await show()
  await fireEvent.press(screen.getByLabelText("Add LAGOON DR to favorites"))
  expect(onToggleStar).toHaveBeenCalledWith("901")

  await show({ starred: true })
  screen.getByLabelText("Remove LAGOON DR from favorites")
})

describe("the menu", () => {
  it("shows the stop on the map, or stars it", async () => {
    const menu = mockRowMenu()
    await show()
    await fireEvent(row(), "longPress")
    menu.choose("Show stop on map")
    expect(showOnMap).toHaveBeenCalledWith({ kind: "stop", stopId: "5" })
    menu.choose("Add to favorites")
    expect(onToggleStar).toHaveBeenCalledWith("901")
  })

  it("doesn't offer the map on the map", async () => {
    const menu = mockRowMenu()
    await show({ starred: true, canShowOnMap: false })
    await fireEvent(row(), "longPress")
    expect(menu.labels()).toEqual(["Remove from favorites", "Cancel"])
  })
})
