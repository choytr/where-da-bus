import { aStop } from "@/testing/gtfs"
import { nextStopAlong, positionOn } from "../nextStop"

/** Goes about 5.5 km north, then about 5.2 km east. */
const LINE = [
  { lat: 21.3, lon: -157.9 },
  { lat: 21.35, lon: -157.9 },
  { lat: 21.35, lon: -157.85 },
]
const FIRST = aStop("first", { lat: 21.31, lon: -157.9 })
const SECOND = aStop("second", { lat: 21.34, lon: -157.9 })
const LAST = aStop("last", { lat: 21.35, lon: -157.86 })
const STOPS = [FIRST, SECOND, LAST]

describe("positionOn", () => {
  it("measures along the line and away from it", () => {
    const position = positionOn(LINE, { lat: 21.35, lon: -157.88 })
    expect(position?.along).toBeCloseTo(5566 + 2073, -2)
    expect(position?.away).toBeCloseTo(0)
  })

  it("measures from the nearest place, not from the nearest corner", () => {
    const beside = { lat: 21.325, lon: -157.901 }
    const position = positionOn(LINE, beside)
    expect(position?.along).toBeCloseTo(2783, -2)
    expect(position?.away).toBeCloseTo(104, 0)
  })

  it.each([
    ["no points", []],
    ["one point", LINE.slice(0, 1)],
  ])("is null for a line with %s", (_, line) => {
    expect(positionOn(line, FIRST)).toBeNull()
  })
})

describe("nextStopAlong", () => {
  it("is the first stop ahead, even right before it", () => {
    const next = (lat: number, lon = -157.9) =>
      nextStopAlong(LINE, STOPS, { lat, lon })
    expect(next(21.3)).toBe(FIRST)
    expect(next(21.3099)).toBe(FIRST)
    expect(next(21.3101)).toBe(SECOND)
    expect(next(21.345)).toBe(LAST)
    expect(next(21.35, -157.85)).toBeNull()
  })

  it("works in the middle of a long straight road", () => {
    const bus = { lat: 21.325, lon: -157.9005 }
    expect(nextStopAlong(LINE, STOPS, bus)).toBe(SECOND)
  })

  it("is null for a bus that isn't on the line", () => {
    const bus = { lat: 21.325, lon: -157.902 }
    expect(nextStopAlong(LINE, STOPS, bus)).toBeNull()
  })

  it("is null without a line", () => {
    expect(nextStopAlong([], STOPS, FIRST)).toBeNull()
  })
})
