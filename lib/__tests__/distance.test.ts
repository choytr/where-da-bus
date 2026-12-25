import { boundingBox, metersBetween } from "@/lib/distance"

describe("metersBetween", () => {
  const stop5 = { lat: 21.321687, lon: -157.907687 } // LAGOON DR + IOLANA PL
  const stop6 = { lat: 21.319702, lon: -157.910531 } // LAGOON DR + KAPALULU PL
  const stop7 = { lat: 21.318565, lon: -157.912124 } // LAGOON DR + MOKUEA PL

  it("returns zero for identical points", () => {
    expect(metersBetween(stop5, stop5)).toBe(0)
  })

  it("measures a short walk between adjacent stops", () => {
    expect(metersBetween(stop5, stop6)).toBeCloseTo(368.1, 0)
  })

  it("measures a longer gap", () => {
    expect(metersBetween(stop5, stop7)).toBeCloseTo(576.0, 0)
  })

  it("is symmetric", () => {
    expect(metersBetween(stop5, stop6)).toBeCloseTo(
      metersBetween(stop6, stop5),
      6,
    )
  })
})

describe("boundingBox", () => {
  const center = { lat: 21.3, lon: -157.9 }

  it("reaches the radius in every direction", () => {
    const box = boundingBox(center, 500)
    const edges = [
      { lat: box.minLat, lon: center.lon },
      { lat: box.maxLat, lon: center.lon },
      { lat: center.lat, lon: box.minLon },
      { lat: center.lat, lon: box.maxLon },
    ]
    for (const edge of edges) {
      const meters = metersBetween(center, edge)
      expect(meters).toBeGreaterThan(495)
      expect(meters).toBeLessThan(505)
    }
  })
})
