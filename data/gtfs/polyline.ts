import type { Coords } from "@/lib/distance"

/**
 * Google's encoded polyline format: about 5 bytes a point instead of 40.
 * https://developers.google.com/maps/documentation/utilities/polylinealgorithm
 *
 * The build script encodes with this file and the app decodes with it, so the
 * two can't disagree. Node runs it directly, so it can only import types.
 */

/** Five decimal places, about a meter. Every stored shape depends on this. */
const PRECISION = 1e5

const CHUNK_BITS = 5
const CHUNK_MASK = 0x1f
/** Set on every chunk of a value except its last. */
const CONTINUATION = 0x20
const ASCII_OFFSET = 63

/** Zigzag encoded (0, -1, 1, -2...), so that small negatives stay short. */
function encodeValue(value: number): string {
  let zigzag = value < 0 ? ~(value << 1) : value << 1
  let out = ""
  while (zigzag >= CONTINUATION) {
    out += String.fromCharCode(
      (CONTINUATION | (zigzag & CHUNK_MASK)) + ASCII_OFFSET,
    )
    zigzag >>= CHUNK_BITS
  }
  return out + String.fromCharCode(zigzag + ASCII_OFFSET)
}

/**
 * Rounds each point before subtracting. The other way around, the rounding
 * errors add up and the line drifts off the road.
 */
export function encodePolyline(points: readonly Coords[]): string {
  let previousLat = 0
  let previousLon = 0
  let out = ""

  for (const point of points) {
    const lat = Math.round(point.lat * PRECISION)
    const lon = Math.round(point.lon * PRECISION)
    out += encodeValue(lat - previousLat)
    out += encodeValue(lon - previousLon)
    previousLat = lat
    previousLon = lon
  }

  return out
}

/** Null if the text ends partway through a value. */
function decodeValue(
  encoded: string,
  start: number,
): { value: number; next: number } | null {
  let zigzag = 0
  let shift = 0
  for (let index = start; index < encoded.length; index += 1) {
    const chunk = encoded.charCodeAt(index) - ASCII_OFFSET
    zigzag |= (chunk & CHUNK_MASK) << shift
    shift += CHUNK_BITS
    if (chunk < CONTINUATION) {
      const value = zigzag & 1 ? ~(zigzag >> 1) : zigzag >> 1
      return { value, next: index + 1 }
    }
  }
  return null
}

/** Truncated text gives the points before the break. */
export function decodePolyline(encoded: string): Coords[] {
  const points: Coords[] = []
  let index = 0
  let lat = 0
  let lon = 0

  while (index < encoded.length) {
    const latStep = decodeValue(encoded, index)
    const lonStep = latStep && decodeValue(encoded, latStep.next)
    if (!latStep || !lonStep) break

    lat += latStep.value
    lon += lonStep.value
    index = lonStep.next
    points.push({ lat: lat / PRECISION, lon: lon / PRECISION })
  }

  return points
}
