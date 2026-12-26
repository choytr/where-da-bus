import { SCHEMA_VERSION } from "@/data/gtfs/schema"
import {
  MANIFEST_URL,
  download,
  findNewer,
  leftovers,
  parseManifest,
  type FetchManifest,
} from "@/data/gtfs/update/download"
import {
  completeCounts,
  fakeDatabaseFiles,
  published,
} from "@/testing/databaseFiles"

function serving(body: unknown, status = 200): FetchManifest {
  return async url => {
    expect(url.split("?")[0]).toBe(MANIFEST_URL)
    return { ok: status === 200, status, json: async () => body }
  }
}

it("asks for the manifest of its own schema version", () => {
  expect(MANIFEST_URL).toMatch(new RegExp(`/manifest-v${SCHEMA_VERSION}.json$`))
})

describe("findNewer", () => {
  it("finds a database built after the current one", async () => {
    expect(await findNewer("2098-01-01T00:00:00Z", serving(published))).toEqual(
      published,
    )
  })

  it("finds nothing if the published one is the same or older", async () => {
    for (const builtAt of [published.builtAt, "2100-01-01T00:00:00Z"]) {
      expect(await findNewer(builtAt, serving(published))).toBeNull()
    }
  })

  it("never asks for the same address twice, which iOS answers itself", async () => {
    const urls: string[] = []
    const fetchManifest: FetchManifest = url => {
      urls.push(url)
      return serving(published)(url)
    }
    await findNewer(published.builtAt, fetchManifest)
    await findNewer(published.builtAt, fetchManifest)
    expect(new Set(urls).size).toBe(2)
  })

  it("ignores another schema version", async () => {
    const other = { ...published, schemaVersion: SCHEMA_VERSION + 1 }
    expect(await findNewer("2098-01-01T00:00:00Z", serving(other))).toBeNull()
  })

  it("rejects if the manifest can't be fetched or read", async () => {
    const builtAt = published.builtAt
    await expect(findNewer(builtAt, serving(published, 404))).rejects.toThrow(
      /HTTP 404/,
    )
    await expect(findNewer(builtAt, serving({ a: 1 }))).rejects.toThrow(
      /could not be read/,
    )
  })
})

describe("parseManifest", () => {
  it("keeps the fields the app uses", () => {
    const extra = { ...published, bytes: 1, feedEndDate: "20990822" }
    expect(parseManifest(extra)).toEqual(published)
  })

  it.each(["schemaVersion", "builtAt", "file", "sha256"] as const)(
    "rejects a manifest without %s",
    key => {
      const { [key]: _, ...rest } = published
      expect(parseManifest(rest)).toBeNull()
    },
  )

  it.each([
    ["an unreadable date", { ...published, builtAt: "last Tuesday" }],
    ["a path out of the folder", { ...published, file: "../../escape.db" }],
    ["a nested file", { ...published, file: "nested/thing.db" }],
    ["null", null],
    ["text", "a string"],
    ["a list", [published]],
  ])("rejects %s", (_, value) => {
    expect(parseManifest(value)).toBeNull()
  })
})

describe("download", () => {
  it("leaves a complete database under its own name", async () => {
    const { files, contents } = fakeDatabaseFiles()

    expect(await download(published, files)).toEqual({
      file: published.file,
      builtAt: published.builtAt,
    })
    expect([...contents]).toEqual([
      ["gtfs.db", "bundled"],
      [published.file, "fresh bytes"],
    ])
  })

  it("replaces what an interrupted download left behind", async () => {
    const { files, contents } = fakeDatabaseFiles()
    contents.set(`${published.file}.part`, "half a database")
    contents.set(published.file, "never recorded as installed")

    await download(published, files)

    expect(contents.get(published.file)).toBe("fresh bytes")
    expect(contents.has(`${published.file}.part`)).toBe(false)
  })

  it.each([
    ["is damaged", { downloads: "truncated" }, /arrived damaged/],
    [
      "is too small",
      { facts: { counts: { ...completeCounts, stops: 40 } } },
      /too small/,
    ],
    [
      "has another schema",
      { facts: { schemaVersion: SCHEMA_VERSION + 1 } },
      /has schema v/,
    ],
    [
      "isn't a database",
      { facts: new Error("file is not a database") },
      /not a database/,
    ],
  ])("deletes a file that %s", async (_, options, message) => {
    const { files, contents } = fakeDatabaseFiles(options)

    await expect(download(published, files)).rejects.toThrow(message)
    expect([...contents]).toEqual([["gtfs.db", "bundled"]])
  })
})

describe("leftovers", () => {
  const kept = `gtfs-v${SCHEMA_VERSION}-20260810T120000Z.db`
  const old = `gtfs-v${SCHEMA_VERSION}-20260801T120000Z.db`

  it("is every download that isn't kept, and the files beside it", () => {
    const names = [kept, `${kept}-wal`, old, `${old}-wal`, `${old}.part`]
    expect(leftovers(names, [kept])).toEqual([old, `${old}-wal`, `${old}.part`])
  })

  it("never includes the bundled database", () => {
    expect(leftovers(["gtfs.db", old], [])).toEqual([old])
  })
})
