import { StyleSheet, Text } from "react-native"
import { screen } from "@testing-library/react-native"
import { ATTRIBUTION } from "@/lib/legal"
import { sheetHeights } from "@/testing/map"
import { METRICS, renderScreen } from "@/testing/screen"
import { useMapLayout } from "../../useMapLayout"
import { FULL, HALF, PEEK } from "../detents"
import { MapSheet } from "../MapSheet"

const TAB_BAR = 83

function Sheet({ detent, mapHeight }: { detent: number; mapHeight?: number }) {
  const layout = useMapLayout(TAB_BAR)
  const height = mapHeight ?? layout.height
  const tabBarOverlap = height === layout.height ? layout.tabBarOverlap : 0
  return (
    <MapSheet ref={null} layout={{ ...layout, detent, tabBarOverlap }}>
      <Text>content</Text>
    </MapSheet>
  )
}
const styleOf = (testID: string) =>
  StyleSheet.flatten(screen.getByTestId(testID).props.style)

it("shows the attribution under the content", async () => {
  await renderScreen(<Sheet detent={HALF} />)
  expect(screen.getByTestId("sheet-content").children).toHaveLength(2)
  screen.getByText("content")
  screen.getByText(ATTRIBUTION)
})

it("leaves the attribution out of the peek, which shows no times", async () => {
  await renderScreen(<Sheet detent={PEEK} />)
  screen.getByText("content")
  expect(screen.queryByText(ATTRIBUTION)).toBeNull()
})

it("keeps the attribution clear of a tab bar over the map", async () => {
  await renderScreen(<Sheet detent={HALF} />)
  expect(styleOf("sheet-attribution").paddingBottom).toBe(TAB_BAR)
})

it("leaves no gap where the tab bar isn't over the map", async () => {
  const { height } = METRICS.frame
  await renderScreen(<Sheet detent={HALF} mapHeight={height - TAB_BAR} />)
  expect(styleOf("sheet-attribution").paddingBottom).toBe(0)
})

it("never lets the content get taller than the sheet can be", async () => {
  await renderScreen(<Sheet detent={HALF} />)
  const { flex, maxHeight } = styleOf("sheet-content")
  expect(flex).toBe(1)
  expect(maxHeight).toBe((sheetHeights()[FULL] ?? 0) - 24)
})
