import { useMemo } from "react"
import { useGtfsQueries } from "@/data/gtfs/queries"
import type { Stop } from "@/data/gtfs/types"
import { useQuery } from "@/lib/useQuery"
import { useFavorites } from "./useFavorites"

const NO_STOPS: readonly Stop[] = []

/** The starred stops, in the order they were starred. */
export function useStarredStops(): {
  stops: readonly Stop[]
  /** "unreadable" is the saved list, "failed" is the stop database. */
  status: "loading" | "ready" | "unreadable" | "failed"
} {
  const { ids, status } = useFavorites()
  const { stopsByIds } = useGtfsQueries()
  const { latest = NO_STOPS, ...query } = useQuery(
    ids.length === 0 ? null : ids.join(),
    () => stopsByIds(ids),
  )

  // Using the latest answer removes a stop as soon as its star is gone.
  const stops = useMemo(() => {
    const byId = new Map(latest.map(stop => [stop.stop_id, stop]))
    return ids.flatMap(id => byId.get(id) ?? [])
  }, [ids, latest])

  if (status === "failed") return { stops, status: "unreadable" }
  if (query.status === "failed") return { stops, status: "failed" }
  const loading = status === "loading" || query.status === "loading"
  return { stops, status: loading ? "loading" : "ready" }
}
