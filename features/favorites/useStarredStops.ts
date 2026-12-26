import { useMemo } from "react"
import { stopCode } from "@/data/gtfs/names"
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
  const { codes, status } = useFavorites()
  const { stopsByCodes } = useGtfsQueries()
  const { latest = NO_STOPS, ...query } = useQuery(
    codes.length === 0 ? null : codes.join(),
    () => stopsByCodes(codes),
  )

  // Using the latest answer removes a stop as soon as its star is gone.
  const stops = useMemo(() => {
    const byCode = new Map(latest.map(stop => [stopCode(stop), stop]))
    return codes.flatMap(code => byCode.get(code) ?? [])
  }, [codes, latest])

  if (status === "failed") return { stops, status: "unreadable" }
  if (query.status === "failed") return { stops, status: "failed" }
  const loading = status === "loading" || query.status === "loading"
  return { stops, status: loading ? "loading" : "ready" }
}
