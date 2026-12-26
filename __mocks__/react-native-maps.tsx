import { createElement, useImperativeHandle, type Ref } from "react"
import type {
  MapMarkerProps,
  MapPolylineProps,
  MapViewProps,
} from "react-native-maps"
import { animateToRegion, getCamera } from "@/testing/map"

/** Renders nothing but its props, for tests to read or to fire events on. */
export default function MapView({
  ref,
  ...props
}: MapViewProps & { ref?: Ref<unknown> }) {
  useImperativeHandle(ref, () => ({ animateToRegion, getCamera }))
  return createElement("MapView", { testID: "map", ...props })
}

export const Marker = (props: MapMarkerProps) =>
  createElement("Marker", { testID: `marker-${props.identifier}`, ...props })

export const Polyline = (props: MapPolylineProps) =>
  createElement("Polyline", props)
