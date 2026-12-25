import type { ApiFailure } from "@/data/thebus"

export const NOTICES = {
  loading: "Loading arrivals…",
  empty: "No buses are due at this stop right now.",
  emptyHint:
    "Service may have finished for the night, or this stop may not be in use.",
  stale: "Showing the last times received.",
  unknownStop: "That stop is not in the bundled stop data.",
} as const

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
