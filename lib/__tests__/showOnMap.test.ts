import { renderHook } from "@testing-library/react-native"
import { router } from "expo-router"
import { showOnMap, useMapRequests } from "@/lib/showOnMap"

const route = { kind: "route", routeId: "31" } as const
const stop = { kind: "stop", stopId: "596" } as const

beforeEach(() => jest.clearAllMocks())

it("tells the map and opens its tab", async () => {
  const onRequest = jest.fn()
  await renderHook(() => useMapRequests(onRequest))
  showOnMap(route)
  expect(onRequest).toHaveBeenCalledWith(route)
  expect(router.navigate).toHaveBeenCalledWith("/")
})

it("closes the screens above the tabs first", async () => {
  jest.mocked(router.canDismiss).mockReturnValueOnce(true)
  showOnMap(route)
  expect(router.dismissAll).toHaveBeenCalled()
})

it("keeps the latest request for a map that isn't there yet, once", async () => {
  showOnMap(route)
  showOnMap(stop)

  const onRequest = jest.fn()
  const { unmount } = await renderHook(() => useMapRequests(onRequest))
  expect(onRequest.mock.calls).toEqual([[stop]])

  await unmount()
  await renderHook(() => useMapRequests(onRequest))
  expect(onRequest).toHaveBeenCalledTimes(1)
})
