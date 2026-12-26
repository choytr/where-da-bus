import AsyncStorage from "@react-native-async-storage/async-storage"
import { SCHEMA_VERSION } from "@/data/gtfs/schema"
import type { Manifest } from "@/data/gtfs/update/download"
import {
  BUNDLED_BUILT_AT,
  loadInstalled,
  loadLastChecked,
  saveInstalled,
} from "@/data/gtfs/update/installed"
import {
  chooseDatabase,
  removeOldDatabases,
  updateStopData,
} from "@/data/gtfs/update/update"
import {
  completeCounts,
  fakeDatabaseFiles,
  published,
} from "@/testing/databaseFiles"

jest.mock("expo-sqlite", () => ({}))
jest.mock("expo-file-system", () => ({}))

const NOW = new Date("2099-08-11T09:00:00.000Z")
const installed = { file: published.file, builtAt: published.builtAt }

const named = (builtAt: string, schema = SCHEMA_VERSION) => ({
  file: `gtfs-v${schema}-${builtAt.replace(/[-:]/g, "")}.db`,
  builtAt,
})

function setUp({
  manifest = published,
  status = 200,
  ...options
}: { manifest?: Manifest; status?: number } & Parameters<
  typeof fakeDatabaseFiles
>[0] = {}) {
  const fake = fakeDatabaseFiles(options)
  const dependencies = {
    fetch: async () => ({
      ok: status === 200,
      status,
      json: async () => manifest,
    }),
    files: fake.files,
    now: () => NOW,
  }
  return { ...fake, dependencies }
}

beforeEach(async () => {
  await AsyncStorage.clear()
})

describe("updateStopData", () => {
  it("installs a newer database", async () => {
    const { dependencies, contents } = setUp()

    expect(await updateStopData(dependencies)).toBe("installed")
    expect(contents.has(published.file)).toBe(true)
    expect(await loadInstalled()).toEqual(installed)
  })

  it("downloads nothing if the installed one is the newest", async () => {
    const { dependencies, downloaded } = setUp()
    await updateStopData(dependencies)

    expect(await updateStopData(dependencies)).toBe("up-to-date")
    expect(downloaded).toHaveLength(1)
  })

  it("downloads nothing older than the bundled database", async () => {
    const { dependencies, downloaded } = setUp({
      manifest: { ...published, ...named("2020-01-01T00:00:00Z") },
    })

    expect(await updateStopData(dependencies)).toBe("up-to-date")
    expect(downloaded).toEqual([])
  })

  it("downloads again if the installed file is gone", async () => {
    await saveInstalled(installed)
    const { dependencies, contents } = setUp()

    expect(await updateStopData(dependencies)).toBe("installed")
    expect(contents.has(published.file)).toBe(true)
  })

  it("replaces a database from another schema version of the same age", async () => {
    const older = named(published.builtAt, 1)
    await saveInstalled(older)
    const { dependencies, contents } = setUp()
    contents.set(older.file, "old tables")

    expect(await updateStopData(dependencies)).toBe("installed")
  })

  it.each([
    ["the check fails", { status: 503 }, /HTTP 503/],
    [
      "the download is incomplete",
      { facts: { counts: { ...completeCounts, stops: 40 } } },
      /too small/,
    ],
  ])("changes nothing if %s", async (_, options, message) => {
    const { dependencies, contents } = setUp(options)

    await expect(updateStopData(dependencies)).rejects.toThrow(message)
    expect(await loadInstalled()).toBeNull()
    expect([...contents.keys()]).toEqual(["gtfs.db"])
  })

  it("notes the time whether or not it worked", async () => {
    await expect(
      updateStopData(setUp({ status: 503 }).dependencies),
    ).rejects.toThrow()
    expect(await loadLastChecked()).toEqual(NOW)

    await AsyncStorage.clear()
    await updateStopData(setUp().dependencies)
    expect(await loadLastChecked()).toEqual(NOW)
  })

  it("is still installed if noting the time fails", async () => {
    const store = jest.mocked(AsyncStorage.setItem)
    const realSetItem = store.getMockImplementation()
    store.mockImplementation(async (key, value) => {
      if (key.includes("lastChecked")) throw new Error("full")
      await realSetItem?.(key, value)
    })
    try {
      expect(await updateStopData(setUp().dependencies)).toBe("installed")
    } finally {
      store.mockImplementation(realSetItem)
    }
  })

  it("downloads once for callers that ask at the same time", async () => {
    const { dependencies, downloaded } = setUp()

    const results = await Promise.all([
      updateStopData(dependencies),
      updateStopData(dependencies),
    ])

    expect(results).toEqual(["installed", "installed"])
    expect(downloaded).toHaveLength(1)
  })
})

describe("chooseDatabase", () => {
  it("uses the installed database", async () => {
    await saveInstalled(installed)
    const { files, contents } = fakeDatabaseFiles()
    contents.set(installed.file, "fresh bytes")

    expect(await chooseDatabase(files)).toEqual(installed)
  })

  it.each([
    ["nothing is installed", null, true],
    ["the file is gone", installed, false],
    ["it has another schema version", named(published.builtAt, 1), true],
    ["the app came with a newer one", named(BUNDLED_BUILT_AT), true],
  ])("uses the bundled one if %s", async (_, database, onDisk) => {
    if (database !== null) await saveInstalled(database)
    const { files, contents } = fakeDatabaseFiles()
    if (database !== null && onDisk) contents.set(database.file, "stop data")

    expect(await chooseDatabase(files)).toBeNull()
  })
})

describe("removeOldDatabases", () => {
  const old = named("2098-08-01T12:00:00Z")

  it("keeps the open, the installed and the bundled one", async () => {
    await saveInstalled(installed)
    const { files, contents } = fakeDatabaseFiles()
    for (const name of [installed.file, old.file, "gtfs-v1-old.db"]) {
      contents.set(name, "stop data")
    }

    await removeOldDatabases("gtfs.db", files)
    expect([...contents.keys()]).toEqual(["gtfs.db", installed.file])

    contents.set(old.file, "stop data")
    await removeOldDatabases(old.file, files)
    expect([...contents.keys()]).toEqual(["gtfs.db", installed.file, old.file])
  })

  it("deletes nothing if storage can't be read", async () => {
    const { files, contents } = fakeDatabaseFiles()
    contents.set(old.file, "stop data")
    jest.mocked(AsyncStorage.getItem).mockRejectedValueOnce(new Error("locked"))

    await expect(removeOldDatabases("gtfs.db", files)).rejects.toThrow("locked")
    expect(contents.has(old.file)).toBe(true)
  })

  it("does nothing while an update is downloading", async () => {
    const { dependencies, files, contents } = setUp()
    const updating = updateStopData(dependencies)
    contents.set(old.file, "stop data")

    await removeOldDatabases("gtfs.db", files)
    expect(contents.has(old.file)).toBe(true)
    await updating
  })
})
