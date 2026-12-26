import { SCHEMA_VERSION, meetsFloor } from "../schema"
import type { DatabaseFiles } from "./files"
import type { InstalledDatabase } from "./installed"

const RELEASE = "https://github.com/choytr/where-da-bus/releases/download/data"

/**
 * Each schema version has its own manifest. With a shared one, the first
 * publish of a new version would quietly end updates for every older app.
 */
export const MANIFEST_URL = `${RELEASE}/manifest-v${SCHEMA_VERSION}.json`

/** Describes the newest published database. Written by `publish.mjs`. */
export type Manifest = {
  schemaVersion: number
  builtAt: string
  file: string
  sha256: string
}

const isText = (value: unknown): value is string =>
  typeof value === "string" && value !== ""

export function parseManifest(value: unknown): Manifest | null {
  if (typeof value !== "object" || value === null) return null
  if (
    !("schemaVersion" in value && typeof value.schemaVersion === "number") ||
    !("builtAt" in value && isText(value.builtAt)) ||
    !("file" in value && isText(value.file)) ||
    !("sha256" in value && isText(value.sha256))
  ) {
    return null
  }
  const { schemaVersion, builtAt, file, sha256 } = value
  if (Number.isNaN(Date.parse(builtAt))) return null
  // The name is used as a file name, so it must not lead to another folder.
  if (/[/\\]/.test(file)) return null
  return { schemaVersion, builtAt, file, sha256 }
}

/** The part of `fetch` this needs. */
export type FetchManifest = (
  url: string,
) => Promise<{ ok: boolean; status: number; json: () => Promise<unknown> }>

// iOS keeps the reply and gives it again for days, without asking GitHub. So
// every request needs an address of its own.
let requests = 0

/**
 * The published database, if it was built after `builtAt`. Rejects if the check
 * itself failed, so that "couldn't check" never looks like "up to date".
 */
export async function findNewer(
  builtAt: string,
  fetchManifest: FetchManifest,
): Promise<Manifest | null> {
  requests += 1
  const response = await fetchManifest(
    `${MANIFEST_URL}?t=${Date.now()}-${requests}`,
  )
  if (!response.ok) {
    throw new Error(
      `Could not read the stop data manifest: HTTP ${response.status}`,
    )
  }
  const manifest = parseManifest(await response.json())
  if (manifest === null) {
    throw new Error("The stop data manifest could not be read.")
  }
  if (manifest.schemaVersion !== SCHEMA_VERSION) return null
  return isNewer(manifest.builtAt, builtAt) ? manifest : null
}

export function isNewer(builtAt: string, than: string): boolean {
  return Date.parse(builtAt) > Date.parse(than)
}

/**
 * Downloads a database and checks it, deleting it if any check fails. It gets
 * its real name last, so a file with that name is always complete.
 */
export async function download(
  manifest: Manifest,
  files: DatabaseFiles,
): Promise<InstalledDatabase> {
  const { file, builtAt } = manifest
  const part = `${file}.part`
  try {
    await files.download(`${RELEASE}/${file}`, part)
    await check(manifest, part, files)
  } catch (error) {
    files.remove(part)
    throw error
  }
  files.remove(file)
  files.rename(part, file)
  return { file, builtAt }
}

async function check(
  manifest: Manifest,
  name: string,
  files: DatabaseFiles,
): Promise<void> {
  const digest = await files.sha256(name)
  if (digest !== manifest.sha256) {
    throw new Error(
      `The stop data arrived damaged (expected ${manifest.sha256}, got ${digest}).`,
    )
  }
  const { schemaVersion, counts } = await files.inspect(name)
  if (schemaVersion !== SCHEMA_VERSION) {
    throw new Error(
      `The stop data has schema v${schemaVersion}, not v${SCHEMA_VERSION}.`,
    )
  }
  if (!meetsFloor(counts)) {
    throw new Error(
      `The stop data is too small to be complete (${JSON.stringify(counts)}).`,
    )
  }
}

const DOWNLOADED = "gtfs-v"

/** The schema version is in the name: `gtfs-v3-20260810T120000Z.db`. */
export function isReadable(file: string): boolean {
  return file.startsWith(`${DOWNLOADED}${SCHEMA_VERSION}-`)
}

/**
 * Every downloaded file that isn't in `keep`, along with the extra files SQLite
 * and unfinished downloads leave beside them. Never the bundled database.
 */
export function leftovers(
  names: readonly string[],
  keep: readonly string[],
): string[] {
  return names.filter(
    name =>
      name.startsWith(DOWNLOADED) && !keep.some(kept => name.startsWith(kept)),
  )
}
