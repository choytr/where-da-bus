import { useCallback, useEffect, useState } from "react"
import { AppState } from "react-native"
import * as Location from "expo-location"
import type { Coords } from "./distance"

export type LocationStatus = "idle" | "loading" | "granted" | "denied" | "error"

type State = {
  readonly status: LocationStatus
  /** The last known position. Kept when a later attempt fails. */
  readonly coords: Coords | null
}

export type LocationState = State & {
  /** Finds the rider again, asking for permission if needed. */
  readonly request: () => Promise<Coords | null>
  /** The same, but does nothing without permission instead of asking. */
  readonly requestIfAllowed: () => Promise<Coords | null>
}

/** The rider's position, found once per request. Never asks on its own. */
export function useLocation(): LocationState {
  const [state, setState] = useState<State>({ status: "idle", coords: null })

  const request = useCallback(async () => {
    setState(current => ({ ...current, status: "loading" }))
    const found = await locate(Location.requestForegroundPermissionsAsync)
    setState(current => ({
      status: found.status,
      coords: found.status === "error" ? current.coords : found.coords,
    }))
    return found.coords
  }, [])

  const requestIfAllowed = useCallback(async () => {
    const found = await locate(Location.getForegroundPermissionsAsync)
    if (found.status === "granted") setState(found)
    return found.coords
  }, [])

  // The rider may be coming back from turning location on in Settings.
  const denied = state.status === "denied"
  useEffect(() => {
    if (!denied) return
    const subscription = AppState.addEventListener("change", status => {
      if (status === "active") void requestIfAllowed()
    })
    return () => subscription.remove()
  }, [denied, requestIfAllowed])

  return { ...state, request, requestIfAllowed }
}

async function locate(
  getPermission: () => Promise<Location.LocationPermissionResponse>,
): Promise<State & { status: "granted" | "denied" | "error" }> {
  try {
    const permission = await getPermission()
    if (!permission.granted) return { status: "denied", coords: null }
    const { coords } = await Location.getCurrentPositionAsync({
      accuracy: Location.Accuracy.Balanced,
    })
    return {
      status: "granted",
      coords: { lat: coords.latitude, lon: coords.longitude },
    }
  } catch {
    return { status: "error", coords: null }
  }
}
