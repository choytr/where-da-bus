import { showRowMenu } from "@/lib/rowMenu"
import { mockRowMenu } from "@/testing/rowMenu"

const first = jest.fn()
const second = jest.fn()
const actions = [
  { label: "First", run: first },
  { label: "Second", run: second },
]

beforeEach(() => jest.clearAllMocks())

it("offers every action and a way out, in the app's own colors", () => {
  const menu = mockRowMenu()
  showRowMenu(actions, "dark")
  expect(menu.open.mock.lastCall?.[0]).toEqual({
    options: ["First", "Second", "Cancel"],
    cancelButtonIndex: 2,
    userInterfaceStyle: "dark",
  })
})

it("runs only the chosen action", () => {
  const menu = mockRowMenu()
  showRowMenu(actions, "light")
  menu.choose("Second")
  expect(second).toHaveBeenCalled()
  expect(first).not.toHaveBeenCalled()
})

it("runs nothing when cancelled", () => {
  const menu = mockRowMenu()
  showRowMenu(actions, "light")
  menu.choose("Cancel")
  expect(first).not.toHaveBeenCalled()
  expect(second).not.toHaveBeenCalled()
})

it("doesn't open an empty menu", () => {
  const menu = mockRowMenu()
  showRowMenu([], "light")
  expect(menu.open).not.toHaveBeenCalled()
})
