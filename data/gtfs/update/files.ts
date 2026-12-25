import { Directory, File } from "expo-file-system"
import { defaultDatabaseDirectory, openDatabaseAsync } from "expo-sqlite"
import {
  COUNTED,
  FLOOR_COUNTS,
  SCHEMA_VERSION_SQL,
  type TableCounts,
} from "../schema"

/** Every file operation an update needs, by file name, so tests can fake it. */
export type DatabaseFiles = {
  /** Replaces `name` if it exists. */
  download: (url: string, name: string) => Promise<void>
  /** In lowercase hex. */
  sha256: (name: string) => Promise<string>
  rename: (from: string, to: string) => void
  /** Does nothing if the file isn't there. */
  remove: (name: string) => void
  list: () => string[]
  /** Rejects if the file isn't a database with the tables this app needs. */
  inspect: (name: string) => Promise<DatabaseFacts>
}

export type DatabaseFacts = { schemaVersion: number; counts: TableCounts }

/** The folder expo-sqlite opens databases from. */
function databaseDirectory(): Directory {
  const reported: unknown = defaultDatabaseDirectory
  if (typeof reported !== "string" || reported === "") {
    throw new Error("expo-sqlite did not report a database directory")
  }
  // expo-sqlite gives a plain path, and expo-file-system wants a URI.
  const uri = reported.startsWith("file://") ? reported : `file://${reported}`
  const directory = new Directory(uri)
  if (!directory.exists) directory.create({ intermediates: true })
  return directory
}

const fileNamed = (name: string) => new File(databaseDirectory(), name)

export const databaseFiles: DatabaseFiles = {
  async download(url, name) {
    const destination = fileNamed(name)
    if (destination.exists) destination.delete()
    await File.downloadFileAsync(url, destination)
  },

  sha256: name => fileNamed(name).digest("SHA-256"),

  rename: (from, to) => fileNamed(from).rename(to),

  remove(name) {
    const file = fileNamed(name)
    if (file.exists) file.delete()
  },

  list: () =>
    databaseDirectory()
      .list()
      .map(entry => entry.name),

  async inspect(name) {
    const db = await openDatabaseAsync(name)
    try {
      const counts = await db.getFirstAsync(FLOOR_COUNTS)
      const meta = await db.getFirstAsync(SCHEMA_VERSION_SQL)
      if (!isTableCounts(counts) || !isSchemaVersion(meta)) {
        throw new Error(`${name} does not have the tables this app queries.`)
      }
      return { schemaVersion: meta.schema_version, counts }
    } finally {
      await db.closeAsync()
    }
  },
}

function isTableCounts(value: unknown): value is TableCounts {
  return (
    typeof value === "object" &&
    value !== null &&
    COUNTED.every(name => typeof Reflect.get(value, name) === "number")
  )
}

function isSchemaVersion(value: unknown): value is { schema_version: number } {
  return (
    typeof value === "object" &&
    value !== null &&
    "schema_version" in value &&
    typeof value.schema_version === "number"
  )
}
