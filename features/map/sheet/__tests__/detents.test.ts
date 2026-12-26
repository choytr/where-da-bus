import { BAND_HEIGHT, HANDLE_HEIGHT, detentsFor } from "../detents"

const TAB_BAR = 83
const NOTCH = 59

it("peeks out with a heading and one row, clear of the tab bar", () => {
  const [peek] = detentsFor(852, 0, NOTCH)
  const [peekOverTabBar] = detentsFor(852, TAB_BAR, NOTCH)
  expect(peek).toBe(HANDLE_HEIGHT + BAND_HEIGHT + 92)
  expect(peekOverTabBar).toBe(peek + TAB_BAR)
})

it("leaves about half of the map at the middle height", () => {
  expect(detentsFor(852, 0, NOTCH)[1]).toBe(425)
})

it("stays clear of the notch at full height", () => {
  expect(detentsFor(852, 0, 0)[2]).toBe(767)
  expect(detentsFor(700, 0, 70)[2]).toBe(614)
})

it("goes up, even where there is hardly any room", () => {
  const [, half, full] = detentsFor(100, 0, NOTCH)
  expect(full).toBeGreaterThan(half)
})
