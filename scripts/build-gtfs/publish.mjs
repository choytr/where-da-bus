/**
 * Publishes the stop data. .github/workflows/gtfs-data.yml runs it twice:
 *
 *     publish.mjs check                     Has the feed changed?
 *     publish.mjs package <source_sha256>   Checks the build and fills dist/
 */

import { DatabaseSync } from "node:sqlite"
import { createHash } from "node:crypto"
import {
  mkdir,
  writeFile,
  readFile,
  copyFile,
  appendFile,
  rm,
} from "node:fs/promises"
import { existsSync } from "node:fs"
import path from "node:path"
import { pathToFileURL } from "node:url"
import {
  SCHEMA_VERSION,
  FLOOR_COUNTS,
  meetsFloor,
} from "../../data/gtfs/schema.ts"
import { downloadFeed } from "./feed.mjs"

const RELEASE_TAG = "data"

/**
 * The file that tells an app of this schema version what to download. The first
 * version of the app only knows "manifest.json", so that name stays with it.
 */
export const manifestNameFor = schemaVersion =>
  schemaVersion === 1 ? "manifest.json" : `manifest-v${schemaVersion}.json`

const ROOT = path.resolve(import.meta.dirname, "../..")
const BUILT = path.join(ROOT, "assets/db/gtfs.db")
const DIST = path.join(ROOT, "dist")

const repo = process.env.GITHUB_REPOSITORY ?? "choytr/where-da-bus"
const manifestUrl = `https://github.com/${repo}/releases/download/${RELEASE_TAG}/${manifestNameFor(SCHEMA_VERSION)}`

const sha256 = buffer => createHash("sha256").update(buffer).digest("hex")

async function emitOutput(entries) {
  const file = process.env.GITHUB_OUTPUT
  const lines = Object.entries(entries).map(([key, value]) => `${key}=${value}`)
  for (const line of lines) console.log(line)
  if (file) await appendFile(file, `${lines.join("\n")}\n`)
}

/** Null if there is none, or if it can't be read. Publishing again is harmless. */
async function publishedManifest() {
  try {
    const response = await fetch(manifestUrl)
    if (!response.ok) return null
    return await response.json()
  } catch {
    return null
  }
}

async function check() {
  const [manifest, feed] = await Promise.all([
    publishedManifest(),
    downloadFeed(),
  ])
  const sourceSha256 = sha256(feed)

  // Not by date: the feed can be replaced long before it expires.
  const changed = manifest?.sourceSha256 !== sourceSha256
  if (!changed) {
    console.log(
      `Upstream feed unchanged (${sourceSha256.slice(0, 12)}…). Nothing to publish.`,
    )
  }
  await emitOutput({ changed: String(changed), source_sha256: sourceSha256 })
}

/** Makes the database for the first version of the app, without what came later. */
export async function downgradeToV1(sourcePath, destPath) {
  await copyFile(sourcePath, destPath)
  const db = new DatabaseSync(destPath)
  db.exec("DROP TABLE route_directions")
  db.exec("DROP TABLE route_shapes")
  db.exec("DROP TABLE shapes")
  db.exec("ALTER TABLE stops DROP COLUMN last_service")
  // This version has room for one list for each direction. It gets the newest.
  db.exec(`
    CREATE TABLE newest_stops (
      route_id     TEXT NOT NULL,
      direction_id TEXT NOT NULL,
      seq          INTEGER NOT NULL,
      stop_id      TEXT NOT NULL,
      PRIMARY KEY (route_id, direction_id, seq)
    ) WITHOUT ROWID;
    INSERT INTO newest_stops
      SELECT route_id, direction_id, seq, stop_id FROM route_stops rs
      WHERE valid_from = (
        SELECT MAX(valid_from) FROM route_stops
        WHERE route_id = rs.route_id AND direction_id = rs.direction_id
      );
    DROP TABLE route_stops;
    ALTER TABLE newest_stops RENAME TO route_stops;
  `)
  db.exec("UPDATE meta SET schema_version = 1")
  // Gives back the space of the dropped tables.
  db.exec("VACUUM")
  db.close()
}

/** Puts a database and its manifest in `dist`. */
async function stageGeneration(
  sourcePath,
  dist,
  { schemaVersion, builtAt, stamp, sourceSha256, feedEndDate },
) {
  const file = `gtfs-v${schemaVersion}-${stamp}.db`
  const bytes = await readFile(sourcePath)
  const manifest = {
    schemaVersion,
    builtAt,
    file,
    bytes: bytes.length,
    sha256: sha256(bytes),
    sourceSha256,
    feedEndDate: feedEndDate ?? null,
  }

  await copyFile(sourcePath, path.join(dist, file))
  await writeFile(
    path.join(dist, manifestNameFor(schemaVersion)),
    `${JSON.stringify(manifest, null, 2)}\n`,
  )
  return manifest
}

export async function pkg(sourceSha256, { built = BUILT, dist = DIST } = {}) {
  if (!sourceSha256)
    throw new Error("usage: publish.mjs package <source_sha256>")
  if (!existsSync(built))
    throw new Error(`${built} missing — run npm run build:gtfs first`)

  const db = new DatabaseSync(built, { readOnly: true })
  const counts = db.prepare(FLOOR_COUNTS).get()
  const feedEndDate = db
    .prepare("SELECT feed_end_date FROM meta LIMIT 1")
    .get().feed_end_date
  db.close()

  // A truncated feed builds a database that is valid in every other way.
  if (!meetsFloor(counts)) {
    throw new Error(
      `Refusing to publish: built database fails the floor — ${JSON.stringify(counts)}. ` +
        "The upstream feed is most likely truncated.",
    )
  }

  const builtAt = new Date().toISOString().replace(/\.\d+Z$/, "Z")
  // Without colons, which are a nuisance in file names.
  const stamp = builtAt.replace(/[-:]/g, "")
  const shared = { builtAt, stamp, sourceSha256, feedEndDate }

  await mkdir(dist, { recursive: true })

  const current = await stageGeneration(built, dist, {
    ...shared,
    schemaVersion: SCHEMA_VERSION,
  })

  const legacyPath = path.join(dist, "gtfs-v1-source.db")
  await downgradeToV1(built, legacyPath)
  const legacy = await stageGeneration(legacyPath, dist, {
    ...shared,
    schemaVersion: 1,
  })
  await rm(legacyPath, { force: true })

  console.log(JSON.stringify({ current, legacy, counts }, null, 2))
  // The workflow uploads the files with these names.
  await emitOutput({
    file: current.file,
    legacy_file: legacy.file,
    manifest: manifestNameFor(SCHEMA_VERSION),
    legacy_manifest: manifestNameFor(1),
  })
  return { current, legacy }
}

if (
  process.argv[1] &&
  pathToFileURL(process.argv[1]).href === import.meta.url
) {
  const [command, argument] = process.argv.slice(2)
  const commands = { check, package: () => pkg(argument) }

  if (!Object.hasOwn(commands, command)) {
    console.error(`usage: publish.mjs <${Object.keys(commands).join("|")}>`)
    process.exit(2)
  }

  commands[command]().catch(error => {
    console.error(error)
    process.exit(1)
  })
}
