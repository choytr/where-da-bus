import { renderHook } from "@testing-library/react-native"
import { useRowMenu } from "@/lib/useRowMenu"
import { mockRowMenu } from "@/testing/rowMenu"
import { TestTheme } from "@/testing/theme"

const first = jest.fn()
const second = jest.fn()
const ACTIONS = [
  { label: "First", run: first },
  { label: "Second", run: second },
]

async function rowProps() {
  const { result } = await renderHook(() => useRowMenu(ACTIONS), {
    wrapper: TestTheme,
  })
  return result.current
}

beforeEach(() => jest.clearAllMocks())

it("offers every action and a way out, in the app's own colors", async () => {
  const menu = mockRowMenu()
  const { onLongPress } = await rowProps()
  onLongPress(expect.anything())
  expect(menu.open.mock.lastCall?.[0]).toEqual({
    options: ["First", "Second", "Cancel"],
    cancelButtonIndex: 2,
    userInterfaceStyle: "light",
  })
})

it.each([
  ["Second", 1],
  ["Cancel", 0],
])("runs only what was chosen: %s", async (label, times) => {
  const menu = mockRowMenu()
  const { onLongPress } = await rowProps()
  onLongPress(expect.anything())
  menu.choose(label)
  expect(second).toHaveBeenCalledTimes(times)
  expect(first).not.toHaveBeenCalled()
})

it("gives VoiceOver the same actions", async () => {
  const { accessibilityActions, onAccessibilityAction } = await rowProps()
  expect(accessibilityActions.map(({ label }) => label)).toEqual([
    "First",
    "Second",
  ])
  onAccessibilityAction({
    ...expect.anything(),
    nativeEvent: { actionName: "Second" },
  })
  expect(second).toHaveBeenCalledTimes(1)
  expect(first).not.toHaveBeenCalled()
})
