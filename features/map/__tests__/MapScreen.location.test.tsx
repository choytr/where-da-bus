import { act, fireEvent, screen } from "@testing-library/react-native"
import * as Linking from "expo-linking"
import * as Location from "expo-location"
import { deferred } from "@/testing/deferred"
import { queries } from "@/testing/gtfs"
import { holdMap, queryMarker, tapMarker, theMap } from "@/testing/map"
import { animateToRegion } from "@/testing/map"
import {
  RIDER,
  lastMove,
  setLocation,
  setUpData,
  showMapScreen,
} from "@/testing/mapScreen"
import { position } from "@/testing/location"
import { FALLBACK_ANCHOR } from "../useAnchoredStops"

jest.mock("@/data/gtfs/queries")
jest.mock("expo-linking", () => ({ openSettings: jest.fn(async () => {}) }))

const askPermission = jest.mocked(Location.requestForegroundPermissionsAsync)
const findPosition = jest.mocked(Location.getCurrentPositionAsync)

const mapIsReady = () => fireEvent(theMap(), "mapReady")
const recenter = () => screen.getByLabelText("Center on my location")
const lastQuery = () => queries.nearby.mock.lastCall?.[0]

beforeEach(setUpData)

it("asks for the location once the map is there, and goes there", async () => {
  setLocation("granted")
  await showMapScreen()
  expect(askPermission).not.toHaveBeenCalled()
  expect(theMap().props.showsUserLocation).toBe(false)

  await mapIsReady()
  expect(lastQuery()).toEqual(RIDER)
  expect(lastMove()?.longitude).toBe(RIDER.lon)
  expect(theMap().props.showsUserLocation).toBe(true)

  await mapIsReady()
  expect(askPermission).toHaveBeenCalledTimes(1)
})

it("doesn't drag the rider away from where they went meanwhile", async () => {
  setLocation("granted")
  const found = deferred<Location.LocationObject>()
  findPosition.mockReturnValue(found.promise)
  await showMapScreen()
  await mapIsReady()
  const elsewhere = { lat: 21.4, lon: -157.9 }
  await holdMap(elsewhere)
  await tapMarker("pending-anchor")
  animateToRegion.mockClear()
  await act(async () => found.resolve(position(RIDER)))
  expect(lastQuery()).toEqual(elsewhere)
  expect(lastMove()).toBeNull()
})

it("says so when location is off, and opens Settings", async () => {
  setLocation("denied")
  await showMapScreen()
  await mapIsReady()
  screen.getByText(/Location is off for this app/)
  expect(lastQuery()).toEqual(FALLBACK_ANCHOR)
  await fireEvent.press(screen.getByLabelText("Turn on location in Settings"))
  expect(Linking.openSettings).toHaveBeenCalledTimes(1)
  expect(askPermission).toHaveBeenCalledTimes(1)
})

it("says so when it can't find the rider, and tries again", async () => {
  setLocation("error")
  await showMapScreen()
  await mapIsReady()
  screen.getByText(/Could not get your location/)
  setLocation("granted")
  await fireEvent.press(recenter())
  expect(screen.queryByText(/Could not get your location/)).toBeNull()
  expect(lastQuery()).toEqual(RIDER)
})

describe("the ⌖ button", () => {
  it("goes to the rider, and closes what was open", async () => {
    setLocation("granted")
    await showMapScreen()
    await mapIsReady()
    await tapMarker("596")
    await holdMap(FALLBACK_ANCHOR)
    const now = { lat: 21.3, lon: -157.83 }
    findPosition.mockResolvedValue(position(now))
    await fireEvent.press(recenter())
    expect(screen.queryByLabelText("Back to nearby stops")).toBeNull()
    expect(queryMarker("pending-anchor")).toBeNull()
    expect(lastQuery()).toEqual(now)
    expect(lastMove()?.longitude).toBe(now.lon)
  })

  it("is busy until the rider is found, and keeps the blue dot", async () => {
    setLocation("granted")
    await showMapScreen()
    await mapIsReady()
    const found = deferred<Location.LocationObject>()
    findPosition.mockReturnValue(found.promise)
    await fireEvent.press(recenter())
    expect(recenter()).toBeBusy()
    expect(theMap().props.showsUserLocation).toBe(true)
    await act(async () => found.resolve(position(RIDER)))
    expect(recenter()).not.toBeBusy()
  })
})
