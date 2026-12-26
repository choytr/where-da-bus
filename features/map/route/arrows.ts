import { metersBetween, type Coords } from "@/lib/distance"

export type Arrow = {
  readonly at: Coords
  /** Degrees clockwise from north. */
  readonly bearing: number
  readonly visible: boolean
}

const SPACING_METERS = 500

/** Far out at sea, where an unused arrow can't cover anything. */
const UNUSED: Arrow = {
  at: { lat: 19.5, lon: -160.5 },
  bearing: 0,
  visible: false,
}

/**
 * Arrows along a line, evenly spaced. Always returns `count` of them, because
 * the map keeps the same markers and only moves them.
 */
export function placeArrows(
  line: readonly Coords[],
  count: number,
): readonly Arrow[] {
  const pieces = piecesOf(line)
  const length = pieces.reduce((sum, piece) => sum + piece.meters, 0)
  const spacing = Math.max(SPACING_METERS, length / count)
  return Array.from(
    { length: count },
    (_, index) => arrowAt(pieces, spacing * (index + 0.5)) ?? UNUSED,
  )
}

type Piece = {
  readonly from: Coords
  readonly to: Coords
  readonly meters: number
}

/** The straight parts of a line, without the ones that go nowhere. */
function piecesOf(line: readonly Coords[]): Piece[] {
  return line.flatMap((from, index) => {
    const to = line[index + 1]
    if (to === undefined) return []
    const meters = metersBetween(from, to)
    return meters === 0 ? [] : { from, to, meters }
  })
}

/** Null if the line is shorter than that. */
function arrowAt(pieces: readonly Piece[], meters: number): Arrow | null {
  let left = meters
  for (const { from, to, meters: length } of pieces) {
    if (left <= length) {
      const fraction = left / length
      const at = {
        lat: from.lat + (to.lat - from.lat) * fraction,
        lon: from.lon + (to.lon - from.lon) * fraction,
      }
      return { at, bearing: bearingBetween(from, to), visible: true }
    }
    left -= length
  }
  return null
}

/** The compass direction from one point to another, from 0 up to 360. */
export function bearingBetween(from: Coords, to: Coords): number {
  const radians = (degrees: number) => (degrees * Math.PI) / 180
  const lat1 = radians(from.lat)
  const lat2 = radians(to.lat)
  const deltaLon = radians(to.lon - from.lon)
  const y = Math.sin(deltaLon) * Math.cos(lat2)
  const x =
    Math.cos(lat1) * Math.sin(lat2) -
    Math.sin(lat1) * Math.cos(lat2) * Math.cos(deltaLon)
  return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360
}
