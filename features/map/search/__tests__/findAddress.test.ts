import * as Location from "expo-location"
import { findAddress, isOnOahu } from "../findAddress"

const geocode = jest.mocked(Location.geocodeAsync)
const reverseGeocode = jest.mocked(Location.reverseGeocodeAsync)

const UH_MANOA = { latitude: 21.2982538, longitude: -157.818837 }
const PENN_STATE = { latitude: 40.811916, longitude: -77.8517852 }

function aPlace(
  parts: Partial<Location.LocationGeocodedAddress>,
): Location.LocationGeocodedAddress {
  return {
    city: null,
    district: null,
    streetNumber: null,
    street: null,
    region: null,
    subregion: null,
    country: null,
    postalCode: null,
    name: null,
    isoCountryCode: null,
    timezone: null,
    formattedAddress: null,
    ...parts,
  }
}

beforeEach(() => {
  geocode.mockReset().mockResolvedValue([UH_MANOA])
  reverseGeocode.mockReset().mockResolvedValue([])
})

const asked = () => geocode.mock.calls.map(([address]) => address)

describe("the question for the geocoder", () => {
  it.each([
    ["  2500 campus road ", "2500 campus road, HI"],
    ["hilo street", "hilo street, HI"],
    ["ohio avenue", "ohio avenue, HI"],
  ])("names the state for %p", async (query, address) => {
    await findAddress(query)
    expect(asked()).toEqual([address])
  })

  it.each(["1000 Bishop St, HI", "kailua, Hawaiʻi", "somewhere on O'ahu"])(
    "leaves %p alone",
    async query => {
      await findAddress(query)
      expect(asked()).toEqual([query])
    },
  )

  it.each([
    ["nothing", []],
    ["something elsewhere", [PENN_STATE]],
  ])("is asked again without the state after %s", async (_, results) => {
    geocode.mockResolvedValueOnce(results)
    const result = await findAddress("ala moana beach")
    expect(asked()).toEqual(["ala moana beach, HI", "ala moana beach"])
    expect(result.kind).toBe("found")
  })

  it("is asked only once if it already had the state", async () => {
    geocode.mockResolvedValue([])
    await findAddress("nowhere, HI")
    expect(asked()).toEqual(["nowhere, HI"])
  })
})

describe("the answer", () => {
  it("is the first place on the island", async () => {
    geocode.mockResolvedValue([PENN_STATE, UH_MANOA])
    expect(await findAddress("university")).toMatchObject({
      kind: "found",
      coords: { lat: UH_MANOA.latitude, lon: UH_MANOA.longitude },
    })
  })

  it("tells apart another place, no place, and no answer", async () => {
    geocode.mockResolvedValue([PENN_STATE])
    expect(await findAddress("university")).toEqual({ kind: "offIsland" })
    geocode.mockResolvedValue([])
    expect(await findAddress("qqqq")).toEqual({ kind: "none" })
    geocode.mockRejectedValue(new Error("offline"))
    expect(await findAddress("qqqq")).toEqual({ kind: "failed" })
    expect(reverseGeocode).not.toHaveBeenCalled()
  })
})

describe("the label", () => {
  const label = async () => {
    const result = await findAddress(" 2500 campus rd ")
    return result.kind === "found" ? result.label : null
  }

  it("is the street and the city", async () => {
    reverseGeocode.mockResolvedValue([
      aPlace({ streetNumber: "2500", street: "Campus Rd", city: "Honolulu" }),
    ])
    expect(await label()).toBe("2500 Campus Rd, Honolulu")
  })

  it("is the name of a place without a street", async () => {
    reverseGeocode.mockResolvedValue([
      aPlace({ name: "Ala Moana Beach Park", city: "Honolulu" }),
    ])
    expect(await label()).toBe("Ala Moana Beach Park, Honolulu")
  })

  it("is what was typed if there is nothing better", async () => {
    expect(await label()).toBe("2500 campus rd")
    reverseGeocode.mockResolvedValue([aPlace({})])
    expect(await label()).toBe("2500 campus rd")
    reverseGeocode.mockRejectedValue(new Error("offline"))
    expect(await label()).toBe("2500 campus rd")
  })
})

describe("isOnOahu", () => {
  it.each([
    ["UH Manoa", 21.2983, -157.8188, true],
    ["Kahuku", 21.7, -158.0, true],
    ["Kaena Point", 21.5746, -158.2811, true],
    ["Hilo", 19.7297, -155.09, false],
    ["Kahului", 20.8893, -156.4729, false],
    ["Lihue", 21.9811, -159.3711, false],
  ])("knows whether %s is", (_, lat, lon, expected) => {
    expect(isOnOahu({ lat, lon })).toBe(expected)
  })
})
