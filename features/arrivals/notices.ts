import { formatFeedDate, parseFeedDate } from "@/data/gtfs/feedValidity"
import type { Stop } from "@/data/gtfs/types"
import type { ApiFailure } from "@/data/thebus"
import { hawaiiDay } from "@/lib/hawaiiTime"

export const NOTICES = {
  loading: "Loading arrivals…",
  empty: "No buses are due at this stop right now.",
  emptyHint:
    "Service may have finished for the night, or this stop may not be in use.",
  stale: "Showing the last times received.",
  unknownStop: "That stop is not in the bundled stop data.",
} as const

/** For a stop that isn't in the newest schedule. It may come back in a later one. */
export function serviceNotice(stop: Stop | null, now: Date): string | null {
  const lastDay = parseFeedDate(stop?.last_service ?? "")
  if (stop === null || lastDay === null) return null
  const date = formatFeedDate(lastDay)
  return hawaiiDay(now) > stop.last_service
    ? `No service since ${date}.`
    : `Last day of service: ${date}.`
}

export function describeFailure(failure: ApiFailure): string {
  switch (failure.kind) {
    case "unauthorized":
      return "Your API key was rejected. Check it in Settings."
    case "api":
      return failure.message
    case "malformed":
      return "The bus service sent a reply this app could not read."
    case "unreachable":
      return "Could not reach the bus service."
  }
}
