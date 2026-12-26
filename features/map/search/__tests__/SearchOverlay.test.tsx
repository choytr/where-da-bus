import { act, fireEvent, screen } from "@testing-library/react-native"
import * as Location from "expo-location"
import { ATTRIBUTION } from "@/lib/legal"
import { deferred } from "@/testing/deferred"
import { aRoute, aStop, queries } from "@/testing/gtfs"
import { renderScreen } from "@/testing/screen"
import { SearchOverlay } from "../SearchOverlay"

jest.mock("@/data/gtfs/queries")

const geocode = jest.mocked(Location.geocodeAsync)
const ON_OAHU = [{ latitude: 21.2982, longitude: -157.8188 }]

async function show() {
  const handlers = {
    onClose: jest.fn(),
    onSelectStop: jest.fn(),
    onSelectRoute: jest.fn(),
    onSelectAddress: jest.fn(),
  }
  await renderScreen(<SearchOverlay tabBarOverlap={0} {...handlers} />)
  return handlers
}
const field = () => screen.getByDisplayValue(/./)
const submit = () => fireEvent(field(), "submitEditing")
const choose = (filter: "address" | "stops" | "routes") =>
  fireEvent.press(screen.getByLabelText(`Search by ${filter}`))

beforeEach(() => {
  geocode.mockReset().mockResolvedValue(ON_OAHU)
  jest.mocked(Location.reverseGeocodeAsync).mockResolvedValue([])
})

it("shows the attribution, and closes", async () => {
  const { onClose } = await show()
  screen.getByText(ATTRIBUTION)
  await fireEvent.press(screen.getByLabelText("Close search"))
  expect(onClose).toHaveBeenCalledTimes(1)
})

it("finds stops and routes", async () => {
  const { onSelectStop, onSelectRoute } = await show()
  queries.searchByName.mockResolvedValue([aStop("5")])
  queries.searchRoutes.mockResolvedValue([aRoute("2")])
  await fireEvent.changeText(screen.getByLabelText("Find an address"), "king")
  await choose("stops")
  await fireEvent.press(await screen.findByText("STOP 5"))
  expect(onSelectStop).toHaveBeenCalledWith(aStop("5"))
  await choose("routes")
  await fireEvent.press(await screen.findByText(/ROUTE 2 LONG NAME/))
  expect(onSelectRoute).toHaveBeenCalledWith(aRoute("2"))
})

describe("an address", () => {
  const search = async () => {
    const handlers = await show()
    const input = screen.getByLabelText("Find an address")
    await fireEvent.changeText(input, "2500 campus rd")
    await submit()
    return handlers
  }

  it("is confirmed before going there", async () => {
    const { onSelectAddress } = await search()
    screen.getByText("Did you mean 2500 campus rd?")
    expect(onSelectAddress).not.toHaveBeenCalled()
    await fireEvent.press(screen.getByText("Go"))
    expect(onSelectAddress).toHaveBeenCalledWith({
      lat: 21.2982,
      lon: -157.8188,
    })
  })

  it("can be turned down", async () => {
    const { onSelectAddress } = await search()
    await fireEvent.press(screen.getByLabelText("Not that address"))
    expect(screen.queryByText(/Did you mean/)).toBeNull()
    expect(onSelectAddress).not.toHaveBeenCalled()
  })

  it.each([
    ["elsewhere", [{ latitude: 40.8, longitude: -77.9 }], /not on Oahu/],
    ["nowhere", [], "No address matched that."],
  ])("that is %s is explained", async (_, results, text) => {
    geocode.mockResolvedValue(results)
    await search()
    screen.getByText(text)
  })

  it("that couldn't be looked up isn't called unknown", async () => {
    geocode.mockRejectedValue(new Error("offline"))
    await search()
    screen.getByText("Could not look up that address.")
  })

  it("is forgotten when the text changes", async () => {
    await search()
    await fireEvent.changeText(field(), "1000 bishop st")
    expect(screen.queryByText(/Did you mean/)).toBeNull()
  })

  it("isn't shown if its answer comes after the text changed", async () => {
    const slow = deferred<Location.LocationGeocodedLocation[]>()
    geocode.mockReturnValue(slow.promise)
    await search()
    screen.getByText("Looking up that address…")
    await fireEvent.changeText(field(), "1000 bishop st")
    await act(async () => slow.resolve(ON_OAHU))
    expect(screen.queryByText(/Did you mean/)).toBeNull()
  })

  it("is only looked up when asked to", async () => {
    await show()
    const input = screen.getByLabelText("Find an address")
    await fireEvent(input, "submitEditing")
    await fireEvent.changeText(input, "2500 campus rd")
    await choose("stops")
    await submit()
    await choose("address")
    expect(geocode).not.toHaveBeenCalled()
  })

  it("is looked up at once when a search for stops suggests it", async () => {
    await show()
    const input = screen.getByLabelText("Find an address")
    await fireEvent.changeText(input, "2500 campus rd")
    await choose("stops")
    await fireEvent.press(await screen.findByText(/search as an address/))
    screen.getByText("Did you mean 2500 campus rd?")
  })
})
