import { act, cleanup, renderHook } from "@testing-library/react-native"
import { useSearch, type SearchFilter } from "@/features/search/useSearch"
import { aRoute, aStop, queries } from "@/testing/gtfs"

jest.mock("@/data/gtfs/queries")

type Input = { query: string; filter?: SearchFilter }

async function search(initialProps: Input) {
  const hook = await renderHook(
    ({ query, filter = "stops" }: Input) => useSearch(query, filter),
    { initialProps },
  )
  return {
    current: () => hook.result.current,
    type: (props: Input) => hook.rerender(props),
    pause: () =>
      act(async () => {
        jest.advanceTimersByTime(175)
      }),
  }
}

const king = aStop("596", { stop_name: "KING ST + BISHOP ST" })
const kapiolani = aStop("41", { stop_name: "KAPIOLANI BL" })

beforeEach(() => jest.useFakeTimers())
afterEach(async () => {
  await cleanup()
  jest.useRealTimers()
})

it("is off with nothing typed", async () => {
  const { current } = await search({ query: "  " })
  expect(current()).toEqual({
    status: "off",
    results: [],
    matches: { stops: 0, routes: 0 },
  })
  expect(queries.searchByName).not.toHaveBeenCalled()
})

it("finds stops and routes, but only lists what the filter asks", async () => {
  queries.searchByName.mockResolvedValue([king, kapiolani])
  queries.searchRoutes.mockResolvedValue([aRoute()])
  const { current, type } = await search({ query: "k" })
  expect(current()).toEqual({
    status: "done",
    results: [
      { kind: "stop", stop: king },
      { kind: "stop", stop: kapiolani },
    ],
    matches: { stops: 2, routes: 1 },
  })

  await type({ query: "k", filter: "routes" })
  expect(current().results).toEqual([{ kind: "route", route: aRoute() }])

  await type({ query: "k", filter: "address" })
  expect(current()).toMatchObject({
    status: "off",
    matches: { stops: 2, routes: 1 },
  })
  expect(queries.searchByName).toHaveBeenCalledTimes(1)
})

it("lists the stop with that exact code first, once", async () => {
  queries.searchByCode.mockResolvedValue(kapiolani)
  queries.searchByName.mockResolvedValue([king, kapiolani])
  const { current } = await search({ query: "41" })
  expect(current().results).toEqual([
    { kind: "stop", stop: kapiolani },
    { kind: "stop", stop: king },
  ])
})

it("tells a failure from an empty result", async () => {
  queries.searchByName.mockRejectedValue(new Error("disk"))
  const { current } = await search({ query: "king" })
  expect(current().status).toBe("failed")
})

it("searches once the typing pauses, and keeps the list until then", async () => {
  queries.searchByName.mockResolvedValue([king])
  const { current, type, pause } = await search({ query: "king" })

  await type({ query: "king s" })
  await type({ query: "king st" })
  expect(current()).toMatchObject({
    status: "running",
    results: [{ kind: "stop", stop: king }],
  })

  queries.searchByName.mockResolvedValue([])
  await pause()
  expect(current()).toMatchObject({ status: "done", results: [] })
  expect(queries.searchByName.mock.calls).toEqual([["king"], ["king st"]])
})

it("clears the list when something else is typed", async () => {
  queries.searchByName.mockResolvedValue([king])
  const { current, type } = await search({ query: "king" })
  await type({ query: "lagoon" })
  expect(current()).toMatchObject({ status: "running", results: [] })
})
