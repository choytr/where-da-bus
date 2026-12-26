import type { StopWithDistance } from "@/data/gtfs/types"
import type { Coords } from "@/lib/distance"
import type { Region } from "../region"
import {
  BUS_LABEL,
  LABEL_OFFSET,
  MARKER,
  POPUP,
  STOP_LABEL,
  type LabelPlacement,
  type Size,
} from "./geometry"

const MAX_STOP_LABELS = 6
const MAX_BUS_LABELS = 4
/** Space to keep around every label. */
const MARGIN = 4

/** Zoomed out further than this, the markers of a route already touch. */
const MAX_STREET_DEGREES = 0.022

/** "street" shows icons and labels. "route" only shows dots. */
export type MapScale = "route" | "street"

export function scaleOf(camera: Region): MapScale {
  return camera.longitudeDelta > MAX_STREET_DEGREES ? "route" : "street"
}

export type LabelledBus = Coords & { readonly number: string }

type LabelInput = {
  stops: readonly StopWithDistance[]
  buses: readonly LabelledBus[]
  camera: Region
  /** The map in points, and how much of its height is above the sheet. */
  viewport: Size & { readonly visibleHeight: number }
  /** These always get a label. */
  selected: {
    readonly stopId: string | null
    /** The bus whose popup is open. */
    readonly busNumber: string | null
    /** The bus of the selected arrival. */
    readonly arrivalBusNumber: string | null
  }
}

/** Which markers get a label, and on which side of the marker. */
export type MapLabels = {
  readonly stops: ReadonlyMap<string, LabelPlacement>
  readonly buses: ReadonlyMap<string, LabelPlacement>
}

type Box = { left: number; right: number; top: number; bottom: number }

type Candidate = {
  readonly id: string
  readonly marker: Box
  readonly label: Size
  /** Labelled even if there is no room. */
  readonly isSelected: boolean
}

/**
 * Finds room for the labels. Buses go before stops, because a stop's name is
 * also in the list. No label ever covers another marker, except a selected one.
 */
export function placeLabels(input: LabelInput): MapLabels {
  const { selected, viewport } = input
  const markerAt = projection(input.camera, viewport)

  const buses = selectedFirst(
    input.buses.map(bus => ({
      id: bus.number,
      marker: markerAt(bus),
      label: bus.number === selected.busNumber ? POPUP : BUS_LABEL,
      isSelected:
        bus.number === selected.busNumber ||
        bus.number === selected.arrivalBusNumber,
    })),
    selected.busNumber,
  )
  const stops = selectedFirst(
    [...input.stops]
      .sort((a, b) => a.meters - b.meters)
      .map(stop => ({
        id: stop.stop_id,
        marker: markerAt(stop),
        label: STOP_LABEL,
        isSelected: stop.stop_id === selected.stopId,
      })),
  )
  if (scaleOf(input.camera) === "route") {
    return { buses: onlySelected(buses), stops: onlySelected(stops) }
  }

  const taken = [...buses, ...stops].map(({ marker }) => marker)
  return {
    buses: place(buses, MAX_BUS_LABELS, viewport, taken),
    stops: place(stops, MAX_STOP_LABELS, viewport, taken),
  }
}

function selectedFirst(
  candidates: readonly Candidate[],
  firstId: string | null = null,
): Candidate[] {
  const rank = ({ id, isSelected }: Candidate) =>
    id === firstId ? 0 : isSelected ? 1 : 2
  return [...candidates].sort((a, b) => rank(a) - rank(b))
}

function onlySelected(
  candidates: readonly Candidate[],
): Map<string, LabelPlacement> {
  return new Map(
    candidates
      .filter(({ isSelected }) => isSelected)
      .map(({ id }) => [id, "below"]),
  )
}

/** Goes through the candidates in order. Adds every label to `taken`. */
function place(
  candidates: readonly Candidate[],
  max: number,
  viewport: LabelInput["viewport"],
  taken: Box[],
): Map<string, LabelPlacement> {
  const placed = new Map<string, LabelPlacement>()
  for (const { id, marker, label, isSelected } of candidates) {
    const isWanted = placed.size < max && isVisible(marker, viewport)
    if (!isSelected && !isWanted) continue

    const free = SIDES.find(side => {
      const box = labelBox(marker, label, side)
      return !taken.some(other => other !== marker && overlaps(box, other))
    })
    if (free === undefined && !isSelected) continue
    const side = free ?? "below"
    placed.set(id, side)
    taken.push(labelBox(marker, label, side))
  }
  return placed
}

const SIDES: readonly LabelPlacement[] = ["below", "above"]

/** Turns a position into the box, in points, that its marker covers. */
function projection(camera: Region, viewport: Size): (at: Coords) => Box {
  return at => {
    const east = (at.lon - camera.longitude) / camera.longitudeDelta
    const south = (camera.latitude - at.lat) / camera.latitudeDelta
    const x = (0.5 + east) * viewport.width
    const y = (0.5 + south) * viewport.height
    return {
      left: x - MARKER.width / 2,
      right: x + MARKER.width / 2,
      top: y - MARKER.height / 2,
      bottom: y + MARKER.height / 2,
    }
  }
}

function labelBox(marker: Box, label: Size, side: LabelPlacement): Box {
  const x = (marker.left + marker.right) / 2
  const y = (marker.top + marker.bottom) / 2
  const top =
    side === "below" ? y + LABEL_OFFSET : y - LABEL_OFFSET - label.height
  return {
    left: x - label.width / 2 - MARGIN,
    right: x + label.width / 2 + MARGIN,
    top: top - MARGIN,
    bottom: top + label.height + MARGIN,
  }
}

function overlaps(a: Box, b: Box): boolean {
  return (
    a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom
  )
}

function isVisible(box: Box, viewport: LabelInput["viewport"]): boolean {
  return (
    box.right > 0 &&
    box.left < viewport.width &&
    box.bottom > 0 &&
    box.top < viewport.visibleHeight
  )
}
