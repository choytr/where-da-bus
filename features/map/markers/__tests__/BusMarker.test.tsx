import { StyleSheet } from "react-native"
import { fireEvent, render, screen } from "@testing-library/react-native"
import { aStop } from "@/testing/gtfs"
import { marker } from "@/testing/map"
import { aVehicle } from "@/testing/thebus"
import { TestTheme } from "@/testing/theme"
import type { BusOnMap } from "../../route/buses"
import { BusMarker, type BusMarkerProps } from "../BusMarker"
import { MARKER, POPUP } from "../geometry"

const BUS: BusOnMap = { vehicle: aVehicle({ number: "252" }), silentMs: 0 }
const NEXT = aStop("5", { stop_name: "KUHIO AVE" })

const show = (props: Partial<BusMarkerProps> = {}) =>
  render(
    <BusMarker
      bus={BUS}
      highlighted={false}
      selected={false}
      label="below"
      nextStop={null}
      onPress={() => {}}
      onPressNextStop={() => {}}
      {...props}
    />,
    { wrapper: TestTheme },
  )
const opacity = (testID: string) =>
  StyleSheet.flatten(screen.getByTestId(testID).props.style).opacity
const boxStyle = () => {
  const [box] = marker("bus-252").children
  if (box === undefined || typeof box === "string") throw new Error("No box")
  return StyleSheet.flatten(box.props.style)
}

it("is at the bus and shows its number", async () => {
  await show()
  expect(marker("bus-252").props).toMatchObject({
    coordinate: { latitude: 21.31, longitude: -157.85 },
    accessibilityLabel: "252",
  })
  expect(opacity("bus-label-252")).toBe(1)
  expect(boxStyle()).toMatchObject(MARKER)
})

it("hides its number without room, but keeps it mounted", async () => {
  await show({ label: null })
  expect(opacity("bus-label-252")).toBe(0)
})

it("keeps the popup mounted, with all of its lines", async () => {
  await show()
  expect(opacity("bus-popup-252")).toBe(0)
  expect(screen.getByTestId("bus-popup-252").children).toHaveLength(4)
})

it("shows the popup instead of the number when selected", async () => {
  await show({ selected: true, nextStop: NEXT })
  expect(opacity("bus-popup-252")).toBe(1)
  expect(opacity("bus-label-252")).toBe(0)
  screen.getByText("On time")
  screen.getByText("Next: KUHIO AVE")
  expect(marker("bus-252").props.accessibilityLabel).toBe(
    "252, On time, here now",
  )
})

it("is big enough for a tap on the popup, on either side", async () => {
  await show({ selected: true })
  const { width, height } = boxStyle()
  expect(width).toBe(POPUP.width)
  expect(height).toBeGreaterThanOrEqual(2 * POPUP.height)
})

it("marks a late and an early bus differently from the others", async () => {
  const colors = new Map<number | null, unknown>()
  for (const adherence of [-10, 10, 0, null]) {
    const vehicle = aVehicle({ number: "252", adherence })
    const { unmount } = await show({ bus: { vehicle, silentMs: 0 } })
    const { style } = screen.getByTestId("bus-dot-252").props
    colors.set(adherence, StyleSheet.flatten(style).borderColor)
    await unmount()
  }
  expect(new Set(colors.values()).size).toBe(3)
  expect(colors.get(0)).toBe(colors.get(null))
})

describe("a tap", () => {
  const tap = async (props: Partial<BusMarkerProps>) => {
    const onPress = jest.fn()
    const onPressNextStop = jest.fn()
    await show({ ...props, onPress, onPressNextStop })
    await fireEvent.press(marker("bus-252"))
    return { onPress, onPressNextStop }
  }

  it.each([
    ["when it isn't selected", { nextStop: NEXT }],
    ["without a next stop", { selected: true }],
  ])("is on the bus %s", async (_, props) => {
    const { onPress, onPressNextStop } = await tap(props)
    expect(onPress).toHaveBeenCalledWith(BUS, expect.anything())
    expect(onPressNextStop).not.toHaveBeenCalled()
  })

  it("is on the next stop when the popup shows one", async () => {
    const { onPress, onPressNextStop } = await tap({
      selected: true,
      nextStop: NEXT,
    })
    expect(onPressNextStop).toHaveBeenCalledWith(NEXT, expect.anything())
    expect(onPress).not.toHaveBeenCalled()
  })
})
