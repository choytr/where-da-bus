import type { RouteDirection, RouteSummary, Stop } from "./types"

/** The number to show for a stop, look it up by, and put in its URL. */
export function stopCode(stop: Stop): string {
  return stop.stop_code || stop.stop_id
}

/** Short enough for a chip: "40", or "SKYLINE" for a route with no number. */
export function routeLabel(route: RouteSummary): string {
  return route.short_name || route.long_name
}

/** For a heading: "Route 40", or "SKYLINE". */
export function routeTitle(route: RouteSummary): string {
  return route.short_name === "" ? route.long_name : `Route ${route.short_name}`
}

export function directionTitle(direction: RouteDirection): string {
  const last = direction.stops.at(-1)
  return last === undefined ? "" : `Toward ${last.stop_name}`
}
