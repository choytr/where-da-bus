export type Coords = { readonly lat: number; readonly lon: number }

const EARTH_RADIUS_METERS = 6_371_000
export const METERS_PER_DEGREE_LAT = 111_320

const toRadians = (degrees: number): number => (degrees * Math.PI) / 180

/** Great-circle distance. */
export function metersBetween(a: Coords, b: Coords): number {
  const lat1 = toRadians(a.lat)
  const lat2 = toRadians(b.lat)
  const deltaLat = toRadians(b.lat - a.lat)
  const deltaLon = toRadians(b.lon - a.lon)

  const h =
    Math.sin(deltaLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(deltaLon / 2) ** 2

  return 2 * EARTH_RADIUS_METERS * Math.asin(Math.sqrt(h))
}

/** How much shorter a degree of longitude is than one of latitude, here. */
export function longitudeScale(lat: number): number {
  return Math.max(Math.cos(toRadians(lat)), 0.01)
}

export type BoundingBox = {
  minLat: number
  maxLat: number
  minLon: number
  maxLon: number
}

/** A square around a circle. Only correct away from the poles and lon 180. */
export function boundingBox(center: Coords, radiusMeters: number): BoundingBox {
  const deltaLat = radiusMeters / METERS_PER_DEGREE_LAT
  const deltaLon = deltaLat / longitudeScale(center.lat)
  return {
    minLat: center.lat - deltaLat,
    maxLat: center.lat + deltaLat,
    minLon: center.lon - deltaLon,
    maxLon: center.lon + deltaLon,
  }
}

export function formatDistance(meters: number): string {
  if (meters < 1000) return `${Math.round(meters)} m`
  return `${(meters / 1000).toFixed(1)} km`
}
