import {
  METERS_PER_DEGREE_LAT,
  longitudeScale,
  type Coords,
} from "@/lib/distance"

/** A bus further from the line than this is somewhere else. */
const ON_LINE_METERS = 150

/** The first stop that a bus on the line hasn't reached. Null if off the line. */
export function nextStopAlong<S extends Coords>(
  line: readonly Coords[],
  stops: readonly S[],
  bus: Coords,
): S | null {
  const position = positionOn(line, bus)
  if (position === null || position.away > ON_LINE_METERS) return null

  let next: { stop: S; along: number } | null = null
  for (const stop of stops) {
    const along = positionOn(line, stop)?.along ?? 0
    if (along > position.along && (next === null || along < next.along)) {
      next = { stop, along }
    }
  }
  return next?.stop ?? null
}

/**
 * The place on the line nearest to a point: meters along the line, and meters
 * away from it. Treats the ground as flat, which is close enough for one city.
 */
export function positionOn(
  line: readonly Coords[],
  point: Coords,
): { along: number; away: number } | null {
  const scale = longitudeScale(point.lat)
  // Meters east and north of the point.
  const flat = line.map(({ lat, lon }) => ({
    x: (lon - point.lon) * METERS_PER_DEGREE_LAT * scale,
    y: (lat - point.lat) * METERS_PER_DEGREE_LAT,
  }))

  let travelled = 0
  let nearest: { along: number; away: number } | null = null
  flat.forEach((from, index) => {
    const to = flat[index + 1]
    if (to === undefined) return
    const dx = to.x - from.x
    const dy = to.y - from.y
    const length = Math.hypot(dx, dy)
    if (length === 0) return

    const toNearest = -(from.x * dx + from.y * dy) / length
    const into = Math.min(Math.max(toNearest, 0), length)
    const away = Math.hypot(
      from.x + (dx * into) / length,
      from.y + (dy * into) / length,
    )
    if (nearest === null || away < nearest.away) {
      nearest = { along: travelled + into, away }
    }
    travelled += length
  })
  return nearest
}
