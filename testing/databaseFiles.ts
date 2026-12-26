import type { TableCounts } from "@/data/gtfs/schema"
import { SCHEMA_VERSION } from "@/data/gtfs/schema"
import type { Manifest } from "@/data/gtfs/update/download"
import type { DatabaseFacts, DatabaseFiles } from "@/data/gtfs/update/files"

export const completeCounts: TableCounts = {
  stops: 3830,
  routes: 118,
  stopRoutes: 8629,
  routeStops: 9235,
  shapes: 532,
  routeShapes: 236,
  routeDirections: 333,
  searchable: 2220,
}

export const published: Manifest = {
  schemaVersion: SCHEMA_VERSION,
  builtAt: "2099-08-10T12:00:00Z",
  file: `gtfs-v${SCHEMA_VERSION}-20990810T120000Z.db`,
  sha256: "sha(fresh bytes)",
}

/** An in-memory database folder, holding the bundled database to start with. */
export function fakeDatabaseFiles(
  options: { downloads?: string; facts?: Partial<DatabaseFacts> | Error } = {},
) {
  const contents = new Map([["gtfs.db", "bundled"]])
  const downloaded: string[] = []

  const files: DatabaseFiles = {
    async download(_url, name) {
      downloaded.push(name)
      contents.set(name, options.downloads ?? "fresh bytes")
    },
    sha256: async name => `sha(${contents.get(name)})`,
    rename(from, to) {
      const body = contents.get(from)
      if (body === undefined) throw new Error(`${from} does not exist`)
      if (contents.has(to)) throw new Error(`${to} already exists`)
      contents.delete(from)
      contents.set(to, body)
    },
    remove(name) {
      contents.delete(name)
    },
    list: () => [...contents.keys()],
    async inspect() {
      if (options.facts instanceof Error) throw options.facts
      return {
        schemaVersion: SCHEMA_VERSION,
        counts: completeCounts,
        ...options.facts,
      }
    },
  }

  return { files, contents, downloaded }
}
