import { useSyncExternalStore } from "react"
import { loadFavorites, saveFavorite } from "@/data/storage/favorites"

export type Favorites = {
  /** Oldest first. After a failure, the last list that was known. */
  readonly ids: readonly string[]
  readonly status: "loading" | "ready" | "failed"
}

const LOADING: Favorites = { ids: [], status: "loading" }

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
    (ids): Favorites => ({ ids, status: "ready" }),
    (): Favorites => ({ ids: favorites.ids, status: "failed" }),
  )
  if (listeners.size === 0) return
  favorites = next
  for (const listener of listeners) listener()
}

export function toggleFavorite(stopId: string): void {
  void update(saveFavorite(stopId, !favorites.ids.includes(stopId)))
}

export function useFavorites(): Favorites {
  return useSyncExternalStore(subscribe, () => favorites)
}
