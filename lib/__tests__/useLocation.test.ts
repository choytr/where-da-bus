import * as Location from "expo-location"
import { act, renderHook } from "@testing-library/react-native"
import { useLocation } from "@/lib/useLocation"
import { mockAppState } from "@/testing/appState"
import { permission, position } from "@/testing/location"

const ask = jest.mocked(Location.requestForegroundPermissionsAsync)
const check = jest.mocked(Location.getForegroundPermissionsAsync)
const locate = jest.mocked(Location.getCurrentPositionAsync)

const HOME = { lat: 21.3, lon: -157.9 }

beforeEach(() => {
  jest.resetAllMocks()
  ask.mockResolvedValue(permission("granted"))
  locate.mockResolvedValue(position(HOME))
})

async function render() {
  const { result } = await renderHook(() => useLocation())
  const request = () => act(async () => void (await result.current.request()))
  return { result, request }
}

it("asks for nothing until it is told to", async () => {
  const { result } = await render()
  expect(result.current).toMatchObject({ status: "idle", coords: null })
  expect(ask).not.toHaveBeenCalled()
})

it("finds the rider", async () => {
  const { result, request } = await render()
  await request()
  expect(result.current).toMatchObject({ status: "granted", coords: HOME })
})

it("doesn't try to find anyone who said no", async () => {
  ask.mockResolvedValue(permission("denied"))
  const { result, request } = await render()
  await request()
  expect(result.current).toMatchObject({ status: "denied", coords: null })
  expect(locate).not.toHaveBeenCalled()
})

it("keeps the last position when a later attempt fails", async () => {
  const { result, request } = await render()
  await request()
  locate.mockRejectedValue(new Error("no signal"))
  await request()
  expect(result.current).toMatchObject({ status: "error", coords: HOME })
})

it("reports an error if asking for permission fails", async () => {
  ask.mockRejectedValue(new Error("already asking"))
  const { result, request } = await render()
  await request()
  expect(result.current.status).toBe("error")
})

describe("requestIfAllowed", () => {
  it("never shows the permission dialog", async () => {
    check.mockResolvedValue(permission("denied"))
    const { result } = await render()
    await act(async () => {
      expect(await result.current.requestIfAllowed()).toBeNull()
    })
    expect(ask).not.toHaveBeenCalled()
    expect(result.current.status).toBe("idle")
  })
})

it("notices when location was turned on in Settings", async () => {
  const goTo = mockAppState()
  ask.mockResolvedValue(permission("denied"))
  const { result, request } = await render()
  await request()

  check.mockResolvedValue(permission("granted"))
  await goTo("active")
  expect(result.current).toMatchObject({ status: "granted", coords: HOME })
})
