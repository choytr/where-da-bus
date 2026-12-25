import AsyncStorage from "@react-native-async-storage/async-storage"
import {
  loadInstalled,
  loadLastChecked,
  saveInstalled,
  saveLastChecked,
} from "@/data/gtfs/update/installed"

const database = {
  file: "gtfs-v3-20260810T120000Z.db",
  builtAt: "2026-08-10T12:00:00Z",
}

beforeEach(async () => {
  await AsyncStorage.clear()
})

describe("the installed database", () => {
  it("is null until one is saved", async () => {
    expect(await loadInstalled()).toBeNull()
    await saveInstalled(database)
    expect(await loadInstalled()).toEqual(database)
  })

  it.each([
    "not json at all",
    JSON.stringify({ file: "x.db" }),
    JSON.stringify(["gtfs-v1-x.db"]),
  ])("is null if storage holds %s", async stored => {
    await AsyncStorage.setItem("gtfs.current.v1", stored)
    expect(await loadInstalled()).toBeNull()
  })

  it("rejects if storage can't be read, so nobody takes that for null", async () => {
    jest.mocked(AsyncStorage.getItem).mockRejectedValueOnce(new Error("locked"))
    await expect(loadInstalled()).rejects.toThrow("locked")
  })
})

describe("the last check", () => {
  it("is null until there has been one", async () => {
    expect(await loadLastChecked()).toBeNull()
    const at = new Date("2026-08-10T12:34:56.000Z")
    await saveLastChecked(at)
    expect(await loadLastChecked()).toEqual(at)
  })

  it("is null if storage holds something that isn't a date", async () => {
    await AsyncStorage.setItem("gtfs.lastChecked.v1", "a while ago")
    expect(await loadLastChecked()).toBeNull()
  })
})
