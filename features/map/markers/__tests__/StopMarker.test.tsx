import { StyleSheet } from "react-native"
import { fireEvent, render, screen } from "@testing-library/react-native"
import { aStop } from "@/testing/gtfs"
import { marker } from "@/testing/map"
import { TestTheme } from "@/testing/theme"
import { MARKER } from "../geometry"
import { StopMarker, type StopMarkerProps } from "../StopMarker"

const STOP = aStop("596", { stop_name: "KING ST + BISHOP ST" })

const show = (props: Partial<StopMarkerProps> = {}) =>
  render(
    <StopMarker
      stop={STOP}
      selected={false}
      label="below"
      scale="street"
      onPress={() => {}}
      {...props}
    />,
    { wrapper: TestTheme },
  )
const nameStyle = () =>
  StyleSheet.flatten(screen.getByText(STOP.stop_name).props.style)

it("is at the stop, and named after it for VoiceOver", async () => {
  await show()
  expect(marker("596").props).toMatchObject({
    coordinate: { latitude: STOP.lat, longitude: STOP.lon },
    accessibilityLabel: STOP.stop_name,
  })
})

it("has no title, because that would open Apple's own popup", async () => {
  await show()
  expect(marker("596").props).not.toHaveProperty("title")
})

it.each(["street", "route"] as const)(
  "keeps its name mounted and its size at %s scale",
  async scale => {
    await show({ scale, label: null })
    expect(nameStyle()).toMatchObject({ opacity: 0, position: "absolute" })
    const [box] = marker("596").children
    expect(box).toHaveStyle(MARKER)
  },
)

it("shows its name on the side with room", async () => {
  await show({ label: "above" })
  expect(nameStyle()).toMatchObject({ opacity: 1, bottom: 37 })
})

it("reports which stop was tapped", async () => {
  const onPress = jest.fn()
  await show({ onPress })
  await fireEvent.press(marker("596"))
  expect(onPress).toHaveBeenCalledWith(STOP, expect.anything())
})
