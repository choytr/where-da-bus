import * as Location from "expo-location"
import type { Coords } from "@/lib/distance"

/** What expo-location answers about permission. For tests that mock it. */
export function permission(
  status: "granted" | "denied",
): Location.LocationPermissionResponse {
  return {
    status:
      status === "granted"
        ? Location.PermissionStatus.GRANTED
        : Location.PermissionStatus.DENIED,
    granted: status === "granted",
    canAskAgain: status === "granted",
    expires: "never",
  }
}

export function position({ lat, lon }: Coords): Location.LocationObject {
  return {
    coords: {
      latitude: lat,
      longitude: lon,
      altitude: null,
      mslAltitude: null,
      accuracy: null,
      altitudeAccuracy: null,
      heading: null,
      speed: null,
    },
    timestamp: 0,
  }
}
