import AsyncStorage from "@react-native-async-storage/async-storage"
import { loadFavorites, saveFavorite } from "@/data/storage/favorites"

beforeEach(async () => {
  await AsyncStorage.clear()
})

it("keeps stars in the order they were added", async () => {
  expect(await loadFavorites()).toEqual([])
  await saveFavorite("4544", true)
  expect(await saveFavorite("596", true)).toEqual(["4544", "596"])
  expect(await loadFavorites()).toEqual(["4544", "596"])
})

it("never stores a stop twice", async () => {
  await saveFavorite("4544", true)
  expect(await saveFavorite("4544", true)).toEqual(["4544"])
})

it("removes a star, or does nothing if there isn't one", async () => {
  await saveFavorite("4544", true)
  expect(await saveFavorite("596", false)).toEqual(["4544"])
  expect(await saveFavorite("4544", false)).toEqual([])
})

it("reads anything that isn't a list of ids as empty", async () => {
  for (const stored of ["not json", '{"a":1}', "[1,2]"]) {
    await AsyncStorage.setItem("favorites.v1", stored)
    expect(await loadFavorites()).toEqual([])
  }
})

it("turns the ids that earlier versions saved into codes", async () => {
  const saved = JSON.stringify(["596", "55_merge", "55"])
  await AsyncStorage.setItem("favorites.v1", saved)
  expect(await loadFavorites()).toEqual(["596", "55"])
  expect(await saveFavorite("55", false)).toEqual(["596"])
})

it("keeps both of two changes made at the same time", async () => {
  await saveFavorite("1", true)
  await Promise.all([saveFavorite("2", true), saveFavorite("1", false)])
  expect(await loadFavorites()).toEqual(["2"])
})

describe("when storage fails", () => {
  it("rejects a read instead of answering that there are none", async () => {
    jest.mocked(AsyncStorage.getItem).mockRejectedValueOnce(new Error("locked"))
    await expect(loadFavorites()).rejects.toThrow("locked")
  })

  it("doesn't overwrite a list it couldn't read", async () => {
    await saveFavorite("4544", true)
    jest.mocked(AsyncStorage.getItem).mockRejectedValueOnce(new Error("locked"))

    await expect(saveFavorite("596", true)).rejects.toThrow("locked")
    expect(await loadFavorites()).toEqual(["4544"])
  })

  it("still saves the next change", async () => {
    jest.mocked(AsyncStorage.setItem).mockRejectedValueOnce(new Error("full"))
    const failed = saveFavorite("4544", true)
    const saved = saveFavorite("596", true)

    await expect(failed).rejects.toThrow("full")
    expect(await saved).toEqual(["596"])
  })
})
