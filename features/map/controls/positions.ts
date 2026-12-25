import { PILL_HEIGHT } from "./pill"

export const EDGE = 12
export const SEARCH_BAR_HEIGHT = 44
export const BUTTON_SIZE = 44
const NOTICE_HEIGHT = 52

/** Where MapKit draws the compass within `mapPadding`. Measured on a phone. */
export const COMPASS_OFFSET = { top: 54, right: 5 }

/** The distance of every control from the top. Each one pushes the next down. */
export function controlPositions(
  topInset: number,
  { hasRoute, hasNotice }: { hasRoute: boolean; hasNotice: boolean },
) {
  const searchBar = topInset + EDGE
  const routePill = searchBar + SEARCH_BAR_HEIGHT + EDGE
  const notice = routePill + (hasRoute ? PILL_HEIGHT + 10 : 0)
  const buttons = notice + (hasNotice ? NOTICE_HEIGHT : 0)
  const compass = buttons + BUTTON_SIZE + EDGE
  return { searchBar, routePill, notice, buttons, compass }
}
