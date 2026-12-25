import { fireEvent, screen } from "@testing-library/react-native"
import { ResultList, type ResultListProps } from "@/features/search/ResultList"
import { showOnMap } from "@/lib/showOnMap"
import { SKYLINE, aRoute, aStop } from "@/testing/gtfs"
import { mockRowMenu } from "@/testing/rowMenu"
import { renderScreen } from "@/testing/screen"

jest.mock("@/lib/showOnMap", () => ({ showOnMap: jest.fn() }))

const OFF = {
  status: "off",
  results: [],
  matches: { stops: 0, routes: 0 },
} as const
const onSelectStop = jest.fn()
const onSelectRoute = jest.fn()
const onSwitchFilter = jest.fn()

const show = (props: Partial<ResultListProps> = {}) =>
  renderScreen(
    <ResultList
      query="lagoon"
      filter="stops"
      filters={["address", "stops", "routes"]}
      search={{ ...OFF, status: "done" }}
      onSelectStop={onSelectStop}
      onSelectRoute={onSelectRoute}
      onSwitchFilter={onSwitchFilter}
      {...props}
    />,
  )

beforeEach(() => jest.clearAllMocks())

it.each([
  ["address", "Type an address, then search."],
  ["stops", "Search for a stop by number or name."],
  ["routes", "Search for a route by number or name."],
] as const)("explains what to type for %s", async (filter, text) => {
  await show({ query: "", filter, search: OFF })
  screen.getByText(text)
})

it("suggests another filter if that would find something", async () => {
  const matches = { stops: 0, routes: 2 }
  await show({ search: { ...OFF, status: "done", matches } })
  expect(screen.queryByText("No stops match that.")).toBeNull()

  await fireEvent.press(screen.getByText("2 routes match — switch to Routes"))
  expect(onSwitchFilter).toHaveBeenCalledWith("routes")
})

it("says that nothing matched, unlike that the search failed", async () => {
  const filters = ["stops"] as const
  const { unmount } = await show({ filters })
  screen.getByText("No stops match that.")
  await unmount()

  await show({ filters, search: { ...OFF, status: "failed" } })
  screen.getByText("Could not search the stop list on this device.")
  expect(screen.queryByText("No stops match that.")).toBeNull()
})

it("keeps the results while it searches", async () => {
  const results = [{ kind: "stop", stop: aStop("901") }] as const
  await show({ search: { ...OFF, status: "running", results } })
  screen.getByText("Searching…")

  await fireEvent.press(screen.getByText("Stop 901"))
  expect(onSelectStop).toHaveBeenCalledWith(aStop("901"))
})

describe("a route", () => {
  const showRoutes = (...routes: ReturnType<typeof aRoute>[]) =>
    show({
      filter: "routes",
      search: {
        ...OFF,
        status: "done",
        results: routes.map(route => ({ kind: "route", route })),
      },
    })

  it("shows its number and opens by its id", async () => {
    await showRoutes(aRoute("40"))
    screen.getByText("ROUTE 40 LONG NAME")
    await fireEvent.press(screen.getByText("40"))
    expect(onSelectRoute).toHaveBeenCalledWith(aRoute("40"))
  })

  it("goes by its name if it has no number", async () => {
    await showRoutes(SKYLINE)
    screen.getByRole("button", { name: "SKYLINE" })
  })

  it("can be shown on the map", async () => {
    const menu = mockRowMenu()
    await showRoutes(aRoute("40"))
    await fireEvent(screen.getByText("40"), "longPress")
    menu.choose("Show route on map")
    expect(showOnMap).toHaveBeenCalledWith({
      kind: "route",
      routeId: "id-for-40",
    })
  })
})
