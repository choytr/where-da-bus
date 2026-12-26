import { useGtfsQueries } from "@/data/gtfs/queries"
import type { RouteSummary, Stop } from "@/data/gtfs/types"
import { useDebounced } from "@/lib/useDebounced"
import { useQuery } from "@/lib/useQuery"

export type SearchFilter = "address" | "stops" | "routes"

export type SearchResult =
  | { readonly kind: "stop"; readonly stop: Stop }
  | { readonly kind: "route"; readonly route: RouteSummary }

export type Search = {
  /** "off" with nothing typed, and for addresses, which aren't searched here. */
  readonly status: "off" | "running" | "done" | "failed"
  /** While running, the results from just before. */
  readonly results: readonly SearchResult[]
  /** How many of each match, whatever the filter is. */
  readonly matches: { readonly stops: number; readonly routes: number }
}

const DEBOUNCE_MS = 175

/** Searches the bundled stops and routes as someone types. */
export function useSearch(query: string, filter: SearchFilter): Search {
  const { searchByCode, searchByName, searchRoutes } = useGtfsQueries()
  const text = query.trim()
  const settledText = useDebounced(text, DEBOUNCE_MS)

  const { data, latest, status } = useQuery(
    settledText === "" ? null : settledText,
    async () => {
      const [byCode, byName, routes] = await Promise.all([
        searchByCode(settledText),
        searchByName(settledText),
        searchRoutes(settledText),
      ])
      const others = byName.filter(stop => stop.stop_id !== byCode?.stop_id)
      const stops = byCode === null ? byName : [byCode, ...others]
      return { text: settledText, stops, routes }
    },
  )

  const isSettled = text === settledText
  const failed = isSettled && status === "failed"
  const answer = isSettled && data !== undefined ? data : latest
  // Typing more or deleting keeps the list. Typing something else clears it.
  const isRelated =
    answer !== undefined &&
    text !== "" &&
    (text.startsWith(answer.text) || answer.text.startsWith(text))
  const { stops, routes } =
    isRelated && !failed ? answer : { stops: [], routes: [] }
  const matches = { stops: stops.length, routes: routes.length }

  if (text === "" || filter === "address") {
    return { status: "off", results: [], matches }
  }
  if (failed) return { status: "failed", results: [], matches }
  return {
    status: isSettled && data !== undefined ? "done" : "running",
    results:
      filter === "stops"
        ? stops.map(stop => ({ kind: "stop", stop }))
        : routes.map(route => ({ kind: "route", route })),
    matches,
  }
}
