import { decodePolyline, encodePolyline } from "@/data/gtfs/polyline"

describe("polyline", () => {
  test("encodes a known polyline byte for byte", () => {
    // Google's own example, the only one here that wasn't made by this code.
    const points = [
      { lat: 38.5, lon: -120.2 },
      { lat: 40.7, lon: -120.95 },
      { lat: 43.252, lon: -126.453 },
    ]
    expect(encodePolyline(points)).toBe("_p~iF~ps|U_ulLnnqC_mqNvxq`@")
  })

  test("decodes that same polyline back to its points", () => {
    expect(decodePolyline("_p~iF~ps|U_ulLnnqC_mqNvxq`@")).toEqual([
      { lat: 38.5, lon: -120.2 },
      { lat: 40.7, lon: -120.95 },
      { lat: 43.252, lon: -126.453 },
    ])
  })

  test("round-trips an Oahu shape at five decimal places", () => {
    const points = [
      { lat: 21.30397, lon: -157.8496 },
      { lat: 21.30401, lon: -157.84972 },
      { lat: 21.3055, lon: -157.85101 },
      { lat: 21.29219, lon: -157.84299 },
    ]
    expect(decodePolyline(encodePolyline(points))).toEqual(points)
  })

  test("an empty line encodes and decodes as nothing", () => {
    expect(encodePolyline([])).toBe("")
    expect(decodePolyline("")).toEqual([])
  })

  /** Rounding after subtracting would move the line further off with every point. */
  test("does not accumulate rounding error across many points", () => {
    const points = Array.from({ length: 2000 }, (_, i) => ({
      lat: 21.3 + i * 0.000015,
      lon: -157.85 - i * 0.000015,
    }))
    const decoded = decodePolyline(encodePolyline(points))
    const last = decoded.at(-1)
    const expected = points.at(-1)
    if (last === undefined || expected === undefined) {
      throw new Error("encode/decode produced an empty line")
    }
    expect(Math.abs(last.lat - expected.lat)).toBeLessThan(0.00001)
    expect(Math.abs(last.lon - expected.lon)).toBeLessThan(0.00001)
  })

  test("a truncated polyline keeps only the points before the break", () => {
    const points = [
      { lat: 21.3, lon: -157.85 },
      { lat: 21.31, lon: -157.86 },
    ]
    const whole = encodePolyline(points)

    // A value cut in half must not become a point far away.
    for (let length = whole.length - 1; length > 0; length -= 1) {
      const decoded = decodePolyline(whole.slice(0, length))
      expect(points.slice(0, decoded.length)).toEqual(decoded)
      expect(decoded.length).toBeLessThan(points.length)
    }
  })
})
