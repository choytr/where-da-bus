import { aDirection, queries } from "@/testing/gtfs"
import { directionIndexFor, findRoute, goesInDirection } from "../direction"

const OUT = aDirection({ headsigns: ["WAIKIKI", "WAIKIKI - VIA KAHALA"] })
const BACK = aDirection({ headsigns: ["KALIHI TRANSIT CENTER"] })
const DIRECTIONS = [OUT, BACK]

describe("directionIndexFor", () => {
  it("finds the direction with that headsign", () => {
    expect(directionIndexFor(DIRECTIONS, "WAIKIKI - VIA KAHALA")).toBe(0)
    expect(directionIndexFor(DIRECTIONS, "KALIHI TRANSIT CENTER")).toBe(1)
  })

  it.each(["waikiki", "GARAGE", null])("doesn't guess for %p", headsign => {
    expect(directionIndexFor(DIRECTIONS, headsign)).toBeUndefined()
  })
})

describe("goesInDirection", () => {
  const goesOut = (headsign: string | null, directions = DIRECTIONS) =>
    goesInDirection(headsign, directions[0] ?? OUT, directions)

  it("goes by the headsign", () => {
    expect(goesOut("WAIKIKI")).toBe(true)
    expect(goesOut("KALIHI TRANSIT CENTER")).toBe(false)
  })

  it.each(["GARAGE", null])("keeps a bus that says %p", headsign => {
    expect(goesOut(headsign)).toBe(true)
  })

  it("keeps a bus whose headsign is used both ways", () => {
    const loop = [aDirection({ headsigns: ["LOOP"] })]
    expect(goesOut("LOOP", [...loop, ...loop])).toBe(true)
  })

  it("keeps every bus if the data has no headsigns for the direction", () => {
    expect(goesOut("KALIHI TRANSIT CENTER", [aDirection(), BACK])).toBe(true)
  })
})

describe("findRoute", () => {
  const find = () => findRoute(queries, { number: "2", headsign: "WAIKIKI" })

  it("finds the route and its direction", async () => {
    queries.routeDirections.mockResolvedValue([BACK, OUT])
    expect(await find()).toEqual({ routeId: "id-for-2", directionIndex: 1 })
    expect(queries.routeDirections).toHaveBeenCalledWith("id-for-2")
  })

  it("leaves the direction open if no direction has the headsign", async () => {
    queries.routeDirections.mockResolvedValue([BACK])
    expect(await find()).toEqual({
      routeId: "id-for-2",
      directionIndex: undefined,
    })
  })

  it("is null for a route that isn't in the data", async () => {
    queries.routeByShortName.mockResolvedValue(null)
    expect(await find()).toBeNull()
  })
})
