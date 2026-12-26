import AsyncStorage from "@react-native-async-storage/async-storage"

/**
 * The starred stops, as stop codes, oldest first. They live outside the stop
 * database and outlast it, and an update can change the id of a stop.
 */
const KEY = "favorites.v1"

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every(item => typeof item === "string")
}

/** Earlier versions saved ids, which are codes that sometimes end in this. */
const withoutSuffix = (saved: string) => saved.replace(/_merge$/, "")

/** Rejects if storage can't be read, so that never looks like "none saved". */
export async function loadFavorites(): Promise<string[]> {
  const raw = await AsyncStorage.getItem(KEY)
  if (raw === null) return []
  try {
    const parsed: unknown = JSON.parse(raw)
    return isStringArray(parsed) ? [...new Set(parsed.map(withoutSuffix))] : []
  } catch {
    return []
  }
}

/** Each save waits for the one before, so that two quick taps both count. */
let lastSave: Promise<unknown> = Promise.resolve()

/** Stars or unstars a stop, and resolves to the new list. */
export function saveFavorite(
  stopCode: string,
  starred: boolean,
): Promise<string[]> {
  const save = async () => {
    const others = (await loadFavorites()).filter(code => code !== stopCode)
    const next = starred ? [...others, stopCode] : others
    await AsyncStorage.setItem(KEY, JSON.stringify(next))
    return next
  }
  const result = lastSave.then(save, save)
  lastSave = result
  return result
}
