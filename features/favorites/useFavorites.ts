import { useSyncExternalStore } from "react"
import { loadFavorites, saveFavorite } from "@/data/storage/favorites"

export type Favorites = {
  /** Stop codes, oldest first. After a failure, the last list that was known. */
  readonly codes: readonly string[]
  readonly status: "loading" | "ready" | "failed"
}

const LOADING: Favorites = { codes: [], status: "loading" }

// One copy for the whole app, so a star changes on every tab at once.
let favorites = LOADING
const listeners = new Set<() => void>()

function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  if (listeners.size === 1) void update(loadFavorites())
  return () => {
    listeners.delete(listener)
    if (listeners.size === 0) favorites = LOADING
  }
}

async function update(change: Promise<string[]>): Promise<void> {
  const next = await change.then(
    (codes): Favorites => ({ codes, status: "ready" }),
    (): Favorites => ({ codes: favorites.codes, status: "failed" }),
  )
  if (listeners.size === 0) return
  favorites = next
  for (const listener of listeners) listener()
}

export function toggleFavorite(stopCode: string): void {
  void update(saveFavorite(stopCode, !favorites.codes.includes(stopCode)))
}

export function useFavorites(): Favorites {
  return useSyncExternalStore(subscribe, () => favorites)
}
