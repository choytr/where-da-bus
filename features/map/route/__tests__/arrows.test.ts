import { bearingBetween, placeArrows } from "../arrows"

const SOUTH = { lat: 21.3, lon: -157.85 }
/** About 4.45 km north of `SOUTH`. */
const NORTH = { lat: 21.34, lon: -157.85 }

const visible = (...args: Parameters<typeof placeArrows>) =>
  placeArrows(...args).filter(arrow => arrow.visible)

describe("bearingBetween", () => {
  it.each([
    ["north", { lat: 21.31, lon: -157.85 }, 0],
    ["east", { lat: 21.3, lon: -157.84 }, 90],
    ["south", { lat: 21.29, lon: -157.85 }, 180],
    ["west", { lat: 21.3, lon: -157.86 }, 270],
  ])("points %s", (_, to, bearing) => {
    expect(bearingBetween(SOUTH, to)).toBeCloseTo(bearing, 1)
  })

  it("knows that a degree of longitude is shorter than one of latitude", () => {
    const to = { lat: 21.31, lon: -157.84 }
    expect(bearingBetween(SOUTH, to)).toBeCloseTo(43, 0)
  })
})

describe("placeArrows", () => {
  it.each([
    ["no line", []],
    ["a single point", [SOUTH]],
    ["a line that goes nowhere", [SOUTH, SOUTH]],
  ])("hides all of them for %s, in one place", (_, line) => {
    const arrows = placeArrows(line, 5)
    expect(arrows).toHaveLength(5)
    expect(new Set(arrows.map(({ at }) => at)).size).toBe(1)
    expect(visible(line, 5)).toEqual([])
  })

  it("spaces them evenly along the line, 500 meters apart", () => {
    const arrows = visible([SOUTH, NORTH], 40)
    expect(arrows).toHaveLength(9)
    const gaps = arrows
      .slice(1)
      .map(({ at }, index) => at.lat - (arrows[index]?.at.lat ?? 0))
    for (const gap of gaps) expect(gap).toBeCloseTo(0.0045, 4)
  })

  it("always returns as many as asked, and spreads them on a long line", () => {
    expect(placeArrows([SOUTH, NORTH], 40)).toHaveLength(40)
    const arrows = visible([SOUTH, NORTH], 4)
    expect(arrows).toHaveLength(4)
    expect(arrows.at(-1)?.at.lat).toBeCloseTo(21.335)
  })

  it("points them the way the line goes", () => {
    expect(visible([SOUTH, NORTH], 4)[0]?.bearing).toBeCloseTo(0)
    expect(visible([NORTH, SOUTH], 4)[0]?.bearing).toBeCloseTo(180)
  })

  it("isn't thrown off by a repeated point", () => {
    expect(placeArrows([SOUTH, SOUTH, NORTH], 4)).toEqual(
      placeArrows([SOUTH, NORTH], 4),
    )
  })
})
