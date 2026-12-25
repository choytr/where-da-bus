import type { Search, SearchFilter } from "./useSearch"

export const FILTER_LABELS: Record<SearchFilter, string> = {
  address: "Address",
  stops: "Stops",
  routes: "Routes",
}

/** A suggestion to look with another filter. */
export type Nudge = { readonly text: string; readonly to: SearchFilter }

/** Finds one if the current filter found nothing but another one might. */
export function nudgeFor({
  query,
  filter,
  filters,
  search,
}: {
  query: string
  filter: SearchFilter
  /** The filters that this search offers. */
  filters: readonly SearchFilter[]
  search: Search
}): Nudge | null {
  const foundNothing =
    search.status === "off" ||
    (search.status === "done" && search.results.length === 0)
  if (query.trim() === "" || !foundNothing) return null

  const isOffered = (other: SearchFilter) =>
    other !== filter && filters.includes(other)
  const stops = isOffered("stops") ? search.matches.stops : 0
  const routes = isOffered("routes") ? search.matches.routes : 0

  if (stops + routes > 0) {
    const to = stops >= routes ? "stops" : "routes"
    const found = [
      ...(stops > 0 ? [`${stops} ${stops === 1 ? "stop" : "stops"}`] : []),
      ...(routes > 0 ? [`${routes} ${routes === 1 ? "route" : "routes"}`] : []),
    ].join(" and ")
    const verb = stops + routes === 1 ? "matches" : "match"
    return { text: `${found} ${verb} — switch to ${FILTER_LABELS[to]}`, to }
  }

  if (isOffered("address")) {
    const text = `No ${filter} match — search as an address`
    return { text, to: "address" }
  }
  return null
}
