import type { ViewStyle } from "react-native"

/** Sizes in points, shared by the markers and by the search for room. */
export type Size = { readonly width: number; readonly height: number }

/** Around whatever is drawn in the middle. Also the part that can be tapped. */
export const MARKER: Size = { width: 34, height: 34 }

/** The `anchor` that puts the middle of a marker's box on its coordinate. */
export const CENTER = { x: 0.5, y: 0.5 }

/** From the middle of a marker to the near edge of its label. */
export const LABEL_OFFSET = MARKER.height / 2 + 3

export const STOP_LABEL: Size = { width: 124, height: 28 }
export const BUS_LABEL: Size = { width: 150, height: 14 }

export const POPUP_LINE = 15
export const POPUP_PADDING = 5
export const POPUP: Size = {
  width: 132,
  height: 4 * POPUP_LINE + 2 * POPUP_PADDING,
}

export type LabelPlacement = "below" | "above"

/** Puts a label beside the middle of its marker's box, outside the layout. */
export function labelPosition(
  box: Size,
  label: Size,
  placement: LabelPlacement | null,
): ViewStyle {
  const edge = placement === "above" ? "bottom" : "top"
  return {
    position: "absolute",
    width: label.width,
    left: (box.width - label.width) / 2,
    [edge]: box.height / 2 + LABEL_OFFSET,
  }
}
