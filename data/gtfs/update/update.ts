import {
  download,
  findNewer,
  isNewer,
  isReadable,
  leftovers,
  type FetchManifest,
} from "./download"
import { databaseFiles, type DatabaseFiles } from "./files"
import {
  BUNDLED_BUILT_AT,
  loadInstalled,
  saveInstalled,
  saveLastChecked,
  type InstalledDatabase,
} from "./installed"

/** An "installed" update is used the next time the app starts. */
export type UpdateResult = "up-to-date" | "installed"

export type UpdateDependencies = {
  fetch: FetchManifest
  files: DatabaseFiles
  now: () => Date
}

const live: UpdateDependencies = {
  fetch: url => fetch(url),
  files: databaseFiles,
  now: () => new Date(),
}

/**
 * The downloaded database to use, or null for the one that came with the app.
 * An app update can bundle newer data than an earlier version downloaded.
 */
export async function chooseDatabase(
  files: DatabaseFiles = databaseFiles,
): Promise<InstalledDatabase | null> {
  const installed = await loadInstalled()
  if (installed === null) return null
  const usable =
    isReadable(installed.file) &&
    isNewer(installed.builtAt, BUNDLED_BUILT_AT) &&
    files.list().includes(installed.file)
  return usable ? installed : null
}

/** Shared, so that the check at launch and "Check now" never both download. */
let running: Promise<UpdateResult> | null = null

/** Downloads newer stop data if there is any. Rejects if it couldn't check. */
export function updateStopData(
  dependencies: UpdateDependencies = live,
): Promise<UpdateResult> {
  running ??= run(dependencies).finally(() => {
    running = null
  })
  return running
}

async function run({
  fetch,
  files,
  now,
}: UpdateDependencies): Promise<UpdateResult> {
  try {
    const current = await chooseDatabase(files)
    const newer = await findNewer(current?.builtAt ?? BUNDLED_BUILT_AT, fetch)
    if (newer === null) return "up-to-date"
    await saveInstalled(await download(newer, files))
    return "installed"
  } finally {
    // Failing to note the time must not turn an installed update into an error.
    await saveLastChecked(now()).catch(() => {})
  }
}

/**
 * Deletes the downloads that are no longer needed. A database that is open is
 * never replaced, so each update leaves one behind.
 */
export async function removeOldDatabases(
  openFile: string,
  files: DatabaseFiles = databaseFiles,
): Promise<void> {
  if (running !== null) return
  // Rejects if storage can't be read, and then nothing is deleted.
  const next = await chooseDatabase(files)
  const keep = next === null ? [openFile] : [openFile, next.file]
  for (const name of leftovers(files.list(), keep)) files.remove(name)
}
