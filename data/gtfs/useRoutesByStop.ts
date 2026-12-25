import type { RouteSummary, Stop } from "@/data/gtfs/types"
import { useQuery } from "@/lib/useQuery"
import { useGtfsQueries } from "./queries"

const NO_ROUTES: ReadonlyMap<string, RouteSummary[]> = new Map()

/** The routes serving each stop. Keeps the old ones until new ones arrive. */
export function useRoutesByStop(stops: readonly Stop[]): {
  routesByStop: ReadonlyMap<string, RouteSummary[]>
  failed: boolean
} {
  const { routesForStops } = useGtfsQueries()
  const ids = stops.map(stop => stop.stop_id)
  const key = ids.length === 0 ? null : ids.join()
  const { latest, status } = useQuery(key, () => routesForStops(ids))
  return { routesByStop: latest ?? NO_ROUTES, failed: status === "failed" }
}
