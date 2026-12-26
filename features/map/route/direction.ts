import type { GtfsQueries } from "@/data/gtfs/queries"
import type { RouteDirection } from "@/data/gtfs/types"
import type { RouteChoice } from "../selection"

/** The direction whose buses show this headsign, if there is one. */
export function directionIndexFor(
  directions: readonly RouteDirection[],
  headsign: string | null,
): number | undefined {
  if (headsign === null) return undefined
  const index = directions.findIndex(({ headsigns }) =>
    headsigns.includes(headsign),
  )
  return index === -1 ? undefined : index
}

/**
 * Whether a bus belongs to a direction, going by its headsign. TheBus sends
 * nothing else to tell. A bus that isn't clearly going the other way does.
 */
export function goesInDirection(
  headsign: string | null,
  direction: RouteDirection,
  directions: readonly RouteDirection[],
): boolean {
  if (headsign === null || direction.headsigns.length === 0) return true
  if (direction.headsigns.includes(headsign)) return true
  return directionIndexFor(directions, headsign) === undefined
}

/** Looks up the route and direction of a bus from what it says on its front. */
export async function findRoute(
  { routeByShortName, routeDirections }: GtfsQueries,
  { number, headsign }: { number: string; headsign: string },
): Promise<RouteChoice | null> {
  const route = await routeByShortName(number)
  if (route === null) return null
  const directions = await routeDirections(route.route_id)
  return {
    routeId: route.route_id,
    directionIndex: directionIndexFor(directions, headsign),
  }
}
