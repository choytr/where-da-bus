import {
  METERS_PER_DEGREE_LAT,
  longitudeScale,
  metersBetween,
  type Coords,
} from "@/lib/distance"

/**
 * What the map shows: its center, and its height and width in degrees. The
 * sheet covers the bottom, so most functions here also take `visible`, the
 * fraction of the map's height above it.
 */
export type Region = {
  latitude: number
  longitude: number
  latitudeDelta: number
  longitudeDelta: number
}

/** Room around a circle that has to fit on the screen. */
const PADDING = 1.15

/** The camera that fits a circle above the sheet. */
export function regionAround(
  center: Coords,
  radiusMeters: number,
  visible = 1,
): Region {
  const degrees = (radiusMeters * 2 * PADDING) / METERS_PER_DEGREE_LAT
  // Keeps a sheet that covers everything from asking for an endless map.
  const camera = {
    latitude: center.lat,
    longitude: center.lon,
    latitudeDelta: degrees / Math.min(Math.max(visible, 0.1), 1),
    longitudeDelta: degrees / longitudeScale(center.lat),
  }
  return centeredOn(camera, center, visible)
}

/** The same zoom, with `target` in the middle of the part above the sheet. */
export function centeredOn(
  camera: Region,
  target: Coords,
  visible = 1,
): Region {
  return {
    ...camera,
    latitude: target.lat - coveredShift(camera, visible),
    longitude: target.lon,
  }
}

/** The middle of the part of the map that is above the sheet. */
export function visibleCenter(camera: Region, visible = 1): Coords {
  return {
    lat: camera.latitude + coveredShift(camera, visible),
    lon: camera.longitude,
  }
}

/** Degrees between the middle of the map and the middle of its visible part. */
function coveredShift(camera: Region, visible: number): number {
  return ((1 - Math.min(Math.max(visible, 0.1), 1)) / 2) * camera.latitudeDelta
}

export function widthInMeters(camera: Region): number {
  return (
    camera.longitudeDelta *
    longitudeScale(camera.latitude) *
    METERS_PER_DEGREE_LAT
  )
}

/** How far the map moved, counted in screens. */
export function screensBetween(from: Region, to: Region): number {
  const width = Math.min(widthInMeters(from), widthInMeters(to))
  if (width === 0) return 0
  return metersBetween(visibleCenter(from), visibleCenter(to)) / width
}
