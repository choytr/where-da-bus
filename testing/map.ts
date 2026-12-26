import { fireEvent, screen } from "@testing-library/react-native"
import type { Camera } from "react-native-maps"
import type { Coords } from "@/lib/distance"
import type { Region } from "@/features/map/region"

/** Records where the app moves the map. The mocked map stays where it is. */
export const animateToRegion = jest.fn<void, [Region, number?]>()
export const getCamera = jest.fn<Promise<Camera>, []>()
/** Records where the app moves the sheet. The mocked sheet does move. */
export const snapToIndex = jest.fn<void, [number]>()

beforeEach(() => {
  animateToRegion.mockReset()
  snapToIndex.mockReset()
  turnMap(0)
})

export const theMap = () => screen.getByTestId("map")

/** The map came to rest here, after the rider or the app moved it. */
export const settleMap = (region: Region) =>
  fireEvent(theMap(), "regionChangeComplete", region)

/** What the map answers the next time it comes to rest. */
export function turnMap(heading: number) {
  getCamera
    .mockReset()
    .mockResolvedValue({
      center: { latitude: 21.3, longitude: -157.85 },
      heading,
      pitch: 0,
    })
}

export const tapMap = () => fireEvent(theMap(), "press")

export const holdMap = ({ lat, lon }: Coords) =>
  fireEvent(theMap(), "longPress", {
    nativeEvent: { coordinate: { latitude: lat, longitude: lon } },
  })

export const marker = (id: string) => screen.getByTestId(`marker-${id}`)
export const queryMarker = (id: string) => screen.queryByTestId(`marker-${id}`)

/** Like on a phone, the map is tapped too unless the marker prevents it. */
export async function tapMarker(id: string) {
  const stopPropagation = jest.fn()
  await fireEvent.press(marker(id), { stopPropagation })
  if (stopPropagation.mock.calls.length === 0) await tapMap()
}

const theSheet = () => screen.getByTestId("bottom-sheet")
export const sheetIndex = (): number => theSheet().props.index
export const sheetHeights = (): number[] => theSheet().props.snapPoints
export const dragSheet = (index: number) =>
  fireEvent(theSheet(), "change", index)
