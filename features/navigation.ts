import { router } from "expo-router"
import { stopCode } from "@/data/gtfs/names"
import type { RouteSummary, Stop } from "@/data/gtfs/types"

export function openStop(stop: Stop): void {
  router.push(`/stop/${encodeURIComponent(stopCode(stop))}`)
}

export function openRoute(route: RouteSummary): void {
  router.push(`/route/${encodeURIComponent(route.route_id)}`)
}
