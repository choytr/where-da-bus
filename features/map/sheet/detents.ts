/** The heights the sheet snaps to, as indices into `detentsFor`. */
export const PEEK = 0
export const HALF = 1
export const FULL = 2

/** What bottom-sheet draws above its content. */
export const HANDLE_HEIGHT = 24
/** Every kind of content starts with a band this high, so nothing jumps. */
export const BAND_HEIGHT = 44
/** A whole row of the list, with its chips. */
const FIRST_ROW_HEIGHT = 92

const GAP_BELOW_NOTCH = 16

export type Detents = readonly [peek: number, half: number, full: number]

/** The sheet's heights in points, for a map this high. */
export function detentsFor(
  mapHeight: number,
  tabBarOverlap: number,
  topInset: number,
): Detents {
  const half = Math.round(mapHeight * 0.4985)
  const full = Math.min(mapHeight * 0.9, mapHeight - topInset - GAP_BELOW_NOTCH)
  return [
    HANDLE_HEIGHT + BAND_HEIGHT + FIRST_ROW_HEIGHT + tabBarOverlap,
    half,
    // They have to go up, even on a map that is too low.
    Math.round(Math.max(full, half + 1)),
  ]
}
