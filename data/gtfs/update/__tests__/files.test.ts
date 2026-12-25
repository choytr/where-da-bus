import * as SQLite from "expo-sqlite"
import { databaseFiles } from "@/data/gtfs/update/files"
import { completeCounts } from "@/testing/databaseFiles"

const FOLDER = "file:///documents/SQLite"

// Like the phone: neither a download nor a rename replaces an existing file.
const mockDisk = new Set<string>()
jest.mock("expo-file-system", () => {
  class File {
    uri: string
    constructor(folder: { uri: string }, name: string) {
      this.uri = `${folder.uri}/${name}`
    }
    get exists() {
      return mockDisk.has(this.uri)
    }
    get name() {
      return this.uri.split("/").at(-1)
    }
    delete() {
      if (!mockDisk.delete(this.uri)) throw new Error("No such file")
    }
    static async downloadFileAsync(_url: string, to: File) {
      if (to.exists) throw new Error("Destination already exists")
      mockDisk.add(to.uri)
    }
  }
  class Directory {
    uri: string
    constructor(uri: string) {
      this.uri = uri
    }
    get exists() {
      return mockDisk.has(this.uri)
    }
    create() {
      mockDisk.add(this.uri)
    }
    list() {
      return [...mockDisk]
        .filter(uri => uri.startsWith(`${this.uri}/`))
        .map(uri => new File(this, uri.slice(this.uri.length + 1)))
    }
  }
  return { Directory, File }
})

const mockClose = jest.fn(async () => {})
/** Answers both queries: the counts and the version. */
const mockRow = jest.fn<Promise<unknown>, []>()
jest.mock("expo-sqlite", () => ({
  defaultDatabaseDirectory: "/documents/SQLite",
  openDatabaseAsync: jest.fn(async () => ({
    getFirstAsync: mockRow,
    closeAsync: mockClose,
  })),
}))

beforeEach(() => {
  jest.clearAllMocks()
  mockDisk.clear()
  mockRow.mockResolvedValue({ ...completeCounts, schema_version: 3 })
})

it("creates the folder before the first database is opened", () => {
  expect(databaseFiles.list()).toEqual([])
  expect(mockDisk).toEqual(new Set([FOLDER]))
})

it("downloads next to the databases, over a file that is there", async () => {
  await databaseFiles.download("https://example.com/new.db", "new.db")
  await databaseFiles.download("https://example.com/new.db", "new.db")
  expect(databaseFiles.list()).toEqual(["new.db"])
})

it("removes a file, and doesn't mind if there is none", () => {
  mockDisk.add(`${FOLDER}/old.db`)
  databaseFiles.remove("old.db")
  databaseFiles.remove("old.db")
  expect(databaseFiles.list()).toEqual([])
})

it("reads what is in a database, and closes it", async () => {
  expect(await databaseFiles.inspect("new.db")).toEqual({
    schemaVersion: 3,
    counts: expect.objectContaining(completeCounts),
  })
  expect(SQLite.openDatabaseAsync).toHaveBeenCalledWith("new.db")
  expect(mockClose).toHaveBeenCalled()
})

it.each([
  ["a count", { ...completeCounts, stops: null, schema_version: 3 }],
  ["a version", completeCounts],
  ["any rows", null],
])("refuses a database without %s, and closes it", async (_, row) => {
  mockRow.mockResolvedValue(row)
  await expect(databaseFiles.inspect("new.db")).rejects.toThrow(
    "new.db does not have the tables",
  )
  expect(mockClose).toHaveBeenCalled()
})
