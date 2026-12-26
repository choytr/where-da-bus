import * as Location from "expo-location"
import type { Coords } from "@/lib/distance"

/** "offIsland" means that it was found, but somewhere else. */
export type AddressResult =
  | { readonly kind: "found"; readonly label: string; readonly coords: Coords }
  | { readonly kind: "offIsland" | "none" | "failed" }

/** Finds an address on Oahu, and what to call it when asking if it's right. */
export async function findAddress(query: string): Promise<AddressResult> {
  const found = await locate(query)
  if (typeof found === "string") return { kind: found }
  return { kind: "found", coords: found, label: await labelFor(found, query) }
}

/**
 * Apple's geocoder doesn't know where the rider is, and answers "university"
 * with one in Pennsylvania. Adding ", HI" helps most queries but makes it find
 * nothing for some, like "ala moana beach", so those are asked again without.
 */
async function locate(
  query: string,
): Promise<Coords | "offIsland" | "none" | "failed"> {
  const plain = query.trim()
  const withState = NAMES_HAWAII.test(plain) ? plain : `${plain}, HI`
  let foundElsewhere = false
  try {
    for (const address of new Set([withState, plain])) {
      const results = await Location.geocodeAsync(address)
      const here = results
        .map(({ latitude, longitude }) => ({ lat: latitude, lon: longitude }))
        .find(isOnOahu)
      if (here !== undefined) return here
      foundElsewhere ||= results.length > 0
    }
  } catch {
    return "failed"
  }
  return foundElsewhere ? "offIsland" : "none"
}

const NAMES_HAWAII = /\b(hi|hawai['ʻ]?i|honolulu|o['ʻ]?ahu)\b/i

export function isOnOahu({ lat, lon }: Coords): boolean {
  return lat >= 21.2 && lat <= 21.75 && lon >= -158.35 && lon <= -157.6
}

/** The address as Apple writes it, or what the rider typed. */
async function labelFor({ lat, lon }: Coords, query: string): Promise<string> {
  const at = { latitude: lat, longitude: lon }
  const [place] = await Location.reverseGeocodeAsync(at).catch(() => [])
  const street = present([place?.streetNumber, place?.street]).join(" ")
  const label = present([street || place?.name, place?.city]).join(", ")
  return label || query.trim()
}

const present = (parts: readonly (string | null | undefined)[]) =>
  parts.filter(part => part !== null && part !== undefined && part !== "")
