/** Every color in the app. Both schemes have to have all of them. */
export type Palette = {
  background: string
  text: string
  /** For less important text. */
  muted: string
  /** Thin lines between things. */
  border: string
  /** Behind the heading of a section. */
  section: string
  /** Behind a route number. */
  chip: string
  /** The star of a favorite. */
  star: string
  /** A bus that reports its position. */
  live: string
  /** A canceled trip. */
  canceled: string
  /** Something went wrong or is out of date. */
  warning: string
  /** The banner over arrivals that couldn't be updated. */
  bannerBg: string
  bannerText: string
  /** A stop on the map. */
  pin: string
  pinGlyph: string
  /** A route's line. Unlike anything else on Apple's map, which has blue roads. */
  route: string
  /** The ring around a late or early bus. Has to stand out between the pins. */
  late: string
  early: string
}

export const LIGHT: Palette = {
  background: "#ffffff",
  text: "#11181c",
  muted: "#687076",
  border: "#e6e8eb",
  section: "#f5f6f7",
  chip: "#eceef0",
  star: "#e5a50a",
  live: "#0a7d33",
  canceled: "#b3261e",
  warning: "#b3261e",
  bannerBg: "#fdf0e3",
  bannerText: "#8a4b08",
  pin: "#0b6bcb",
  pinGlyph: "#ffffff",
  route: "#d92b2b",
  late: "#b26a00",
  early: "#6a4fc9",
}

export const DARK: Palette = {
  background: "#101314",
  text: "#ecedee",
  muted: "#9ba1a6",
  border: "#2a2f31",
  section: "#171c1e",
  chip: "#22282a",
  star: "#f5c518",
  live: "#4ac26b",
  canceled: "#f2836b",
  warning: "#f2b8b5",
  bannerBg: "#3a2a14",
  bannerText: "#f0c48a",
  pin: "#3b9dff",
  pinGlyph: "#0b1f33",
  route: "#ff5a52",
  late: "#f0a33c",
  early: "#a996f2",
}
