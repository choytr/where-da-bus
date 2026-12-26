import AsyncStorage from "@react-native-async-storage/async-storage"
import { act, renderHook, waitFor } from "@testing-library/react-native"
import { toggleFavorite, useFavorites } from "@/features/favorites/useFavorites"

beforeEach(async () => {
  await AsyncStorage.clear()
})

const save = (codes: string[]) =>
  AsyncStorage.setItem("favorites.v1", JSON.stringify(codes))

it("loads the saved stops", async () => {
  await save(["1", "2"])
  const { result } = await renderHook(() => useFavorites())
  await waitFor(() =>
    expect(result.current).toEqual({ codes: ["1", "2"], status: "ready" }),
  )
})

it("changes everywhere at once", async () => {
  const map = await renderHook(() => useFavorites())
  const stops = await renderHook(() => useFavorites())

  await act(async () => toggleFavorite("7"))
  await waitFor(() => expect(map.result.current.codes).toEqual(["7"]))
  expect(stops.result.current.codes).toEqual(["7"])

  await act(async () => toggleFavorite("7"))
  await waitFor(() => expect(map.result.current.codes).toEqual([]))
})

it("says so when storage can't be read", async () => {
  jest.mocked(AsyncStorage.getItem).mockRejectedValueOnce(new Error("locked"))
  const { result } = await renderHook(() => useFavorites())
  await waitFor(() => expect(result.current.status).toBe("failed"))
})

it("keeps the list when a save fails, and recovers on the next one", async () => {
  await save(["1"])
  const { result } = await renderHook(() => useFavorites())
  await waitFor(() => expect(result.current.status).toBe("ready"))

  jest.mocked(AsyncStorage.setItem).mockRejectedValueOnce(new Error("full"))
  await act(async () => toggleFavorite("2"))
  await waitFor(() =>
    expect(result.current).toEqual({ codes: ["1"], status: "failed" }),
  )

  await act(async () => toggleFavorite("2"))
  await waitFor(() =>
    expect(result.current).toEqual({ codes: ["1", "2"], status: "ready" }),
  )
})
