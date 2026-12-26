import {
  METERS_PER_DEGREE_LAT,
  longitudeScale,
  metersBetween,
} from "@/lib/distance"
import {
  centeredOn,
  regionAround,
  screensBetween,
  visibleCenter,
  widthInMeters,
  type Region,
} from "../region"

const CENTER = { lat: 21.3069, lon: -157.8583 }
const CAMERA: Region = {
  latitude: CENTER.lat,
  longitude: CENTER.lon,
  latitudeDelta: 0.04,
  longitudeDelta: 0.02,
}
const moved = (camera: Region, screens: number): Region => ({
  ...camera,
  longitude: camera.longitude + screens * camera.longitudeDelta,
})

describe("regionAround", () => {
  it("fits the circle in both directions, with a little room", () => {
    const { latitudeDelta, longitudeDelta } = regionAround(CENTER, 1000)
    const height = latitudeDelta * METERS_PER_DEGREE_LAT
    const width =
      longitudeDelta * METERS_PER_DEGREE_LAT * longitudeScale(CENTER.lat)
    expect(height).toBeCloseTo(2300)
    expect(width).toBeCloseTo(2300)
  })

  it("fits it above the sheet", () => {
    const region = regionAround(CENTER, 1000, 0.5)
    const whole = regionAround(CENTER, 1000)
    expect(region.latitudeDelta).toBeCloseTo(2 * whole.latitudeDelta)
    expect(region.longitudeDelta).toBe(whole.longitudeDelta)
    const { lat, lon } = visibleCenter(region, 0.5)
    expect(lat).toBeCloseTo(CENTER.lat)
    expect(lon).toBeCloseTo(CENTER.lon)
  })

  it("stays finite when the sheet covers everything, and at a pole", () => {
    expect(regionAround(CENTER, 1000, 0).latitudeDelta).toBeLessThan(1)
    const { longitudeDelta } = regionAround({ lat: 90, lon: 0 }, 1000)
    expect(Number.isFinite(longitudeDelta)).toBe(true)
  })
})

describe("centeredOn", () => {
  const TARGET = { lat: 21.35, lon: -157.9 }

  it("keeps the zoom", () => {
    expect(centeredOn(CAMERA, TARGET)).toEqual({
      latitude: 21.35,
      longitude: -157.9,
      latitudeDelta: 0.04,
      longitudeDelta: 0.02,
    })
  })

  it.each([1, 0.8, 0.5])(
    "puts the target in the middle of the visible %p of the map",
    visible => {
      const { lat, lon } = visibleCenter(
        centeredOn(CAMERA, TARGET, visible),
        visible,
      )
      expect(lat).toBeCloseTo(TARGET.lat)
      expect(lon).toBeCloseTo(TARGET.lon)
    },
  )
})

describe("widthInMeters", () => {
  it("is the distance from one side to the other", () => {
    const side = { ...CENTER, lon: CENTER.lon + CAMERA.longitudeDelta }
    expect(widthInMeters(CAMERA)).toBeCloseTo(metersBetween(CENTER, side), -1)
  })
})

describe("screensBetween", () => {
  it("counts how far the map moved in screens", () => {
    expect(screensBetween(CAMERA, CAMERA)).toBe(0)
    expect(screensBetween(CAMERA, moved(CAMERA, 1))).toBeCloseTo(1, 1)
  })

  it("counts in the smaller of the two screens after a zoom", () => {
    const zoomedIn = { ...moved(CAMERA, 1), longitudeDelta: 0.01 }
    expect(screensBetween(CAMERA, zoomedIn)).toBeCloseTo(2, 1)
    expect(screensBetween(zoomedIn, CAMERA)).toBeCloseTo(2, 1)
  })

  it("is zero for a map without a width", () => {
    const flat = { ...CAMERA, longitudeDelta: 0 }
    expect(screensBetween(flat, moved(CAMERA, 1))).toBe(0)
  })
})
