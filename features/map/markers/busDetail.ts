import type { BusOnMap } from "../route/buses"
import { adherenceOf } from "./adherence"

/** The lines of a bus's popup, except for its next stop. */
export function busDetail({ vehicle, silentMs }: BusOnMap): readonly string[] {
  return [
    vehicle.number,
    describeAdherence(vehicle.adherence),
    describeSilence(silentMs),
  ]
}

export function describeAdherence(minutes: number | null): string {
  if (minutes === null) return "Not reporting"
  const rounded = Math.abs(Math.round(minutes))
  switch (adherenceOf(minutes)) {
    case "late":
      return `${rounded} min behind`
    case "early":
      return `${rounded} min ahead`
    default:
      return "On time"
  }
}

/** In steps of 15 seconds, because it isn't updated more often than that. */
export function describeSilence(ms: number): string {
  const seconds = Math.floor(ms / 1000)
  if (seconds < 15) return "here now"
  if (seconds < 60) return `here ${Math.floor(seconds / 15) * 15} s ago`
  return `here ${Math.floor(seconds / 60)} min ago`
}
