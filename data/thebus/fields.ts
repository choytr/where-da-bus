import type { Coords } from "@/lib/distance"
import type { ApiFailure } from "./types"

/** Every field arrives as text, and a missing value as "". */
export function emptyToNull(value: string | null | undefined): string | null {
  return value === undefined || value === "" ? null : value
}

/** Reads a position. "0", "0" is how the feed says it has none. */
export function toCoords(
  latitude: string | null,
  longitude: string | null,
): Coords | null {
  if (latitude === null || longitude === null) return null
  const lat = Number(latitude)
  const lon = Number(longitude)
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null
  return lat === 0 && lon === 0 ? null : { lat, lon }
}

const KEY_REJECTED = [
  "invalid or unspecified api key",
  "application key was not found",
]

/** Errors come back as HTTP 200, so only the message tells them apart. */
export function toFailure(message: string): ApiFailure {
  const text = message.toLowerCase()
  return KEY_REJECTED.some(rejection => text.includes(rejection))
    ? { kind: "unauthorized" }
    : { kind: "api", message }
}
