import AsyncStorage from "@react-native-async-storage/async-storage"
import bundled from "@/assets/db/gtfs.json"

const INSTALLED = "gtfs.current.v1"
const LAST_CHECKED = "gtfs.lastChecked.v1"

/** The stop data that ships inside the app, used whenever nothing newer is. */
export const BUNDLED_FILE = "gtfs.db"
export const BUNDLED_BUILT_AT = bundled.builtAt

/** A downloaded copy of the stop data. */
export type InstalledDatabase = { file: string; builtAt: string }

function isInstalledDatabase(value: unknown): value is InstalledDatabase {
  return (
    typeof value === "object" &&
    value !== null &&
    "file" in value &&
    typeof value.file === "string" &&
    "builtAt" in value &&
    typeof value.builtAt === "string"
  )
}

/** Null if nothing was ever downloaded. Rejects if storage can't be read. */
export async function loadInstalled(): Promise<InstalledDatabase | null> {
  const raw = await AsyncStorage.getItem(INSTALLED)
  if (raw === null) return null
  try {
    const parsed: unknown = JSON.parse(raw)
    return isInstalledDatabase(parsed) ? parsed : null
  } catch {
    return null
  }
}

/** Only call this with a file that passed every check in `download.ts`. */
export async function saveInstalled(
  database: InstalledDatabase,
): Promise<void> {
  await AsyncStorage.setItem(INSTALLED, JSON.stringify(database))
}

/** When the app last looked for an update, whether or not that worked. */
export async function loadLastChecked(): Promise<Date | null> {
  try {
    const raw = await AsyncStorage.getItem(LAST_CHECKED)
    const date = new Date(raw ?? "")
    return Number.isNaN(date.getTime()) ? null : date
  } catch {
    return null
  }
}

export async function saveLastChecked(at: Date): Promise<void> {
  await AsyncStorage.setItem(LAST_CHECKED, at.toISOString())
}
