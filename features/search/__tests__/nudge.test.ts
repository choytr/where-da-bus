import { nudgeFor } from "@/features/search/nudge"
import type { Search, SearchFilter } from "@/features/search/useSearch"
import { aStop } from "@/testing/gtfs"

const found = (matches: Search["matches"]): Search => ({
  status: "done",
  results: [],
  matches,
})
const nothing = found({ stops: 0, routes: 0 })

const ask = (
  filter: SearchFilter,
  search: Search,
  filters: readonly SearchFilter[] = ["address", "stops", "routes"],
) => nudgeFor({ query: "ala moana", filter, filters, search })

it.each<[SearchFilter, Search["matches"], string, SearchFilter]>([
  [
    "address",
    { stops: 5, routes: 1 },
    "5 stops and 1 route match — switch to Stops",
    "stops",
  ],
  [
    "stops",
    { stops: 0, routes: 2 },
    "2 routes match — switch to Routes",
    "routes",
  ],
  [
    "stops",
    { stops: 0, routes: 1 },
    "1 route matches — switch to Routes",
    "routes",
  ],
  [
    "routes",
    { stops: 1, routes: 0 },
    "1 stop matches — switch to Stops",
    "stops",
  ],
])("from %s with %j, suggests: %s", (filter, matches, text, to) => {
  expect(ask(filter, found(matches))).toEqual({ text, to })
})

it("suggests an address if no stop or route matches", () => {
  const text = "No stops match — search as an address"
  expect(ask("stops", nothing)).toEqual({ text, to: "address" })
})

it("only suggests a filter that is on offer", () => {
  expect(ask("stops", nothing, ["stops", "routes"])).toBeNull()
})

it("never counts what the current filter found", () => {
  const search = found({ stops: 3, routes: 0 })
  expect(ask("stops", search)?.to).toBe("address")
})

it("has nothing to suggest without a query", () => {
  const search = found({ stops: 5, routes: 0 })
  const filters = ["address", "stops"] as const
  expect(
    nudgeFor({ query: " ", filter: "address", filters, search }),
  ).toBeNull()
})

it.each<[string, Search]>([
  [
    "there are results",
    { ...nothing, results: [{ kind: "stop", stop: aStop() }] },
  ],
  ["the search is running", { ...nothing, status: "running" }],
  ["the search failed", { ...nothing, status: "failed" }],
])("suggests nothing if %s", (_, search) => {
  expect(ask("stops", search)).toBeNull()
})
