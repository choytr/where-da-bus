import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react"
import { withCache } from "./cache"
import { createTheBusClient, type TheBusClient } from "./client"

export type ApiKeyStorage = {
  load: () => Promise<string | null>
  save: (key: string) => Promise<void>
  clear: () => Promise<void>
}

export type TheBus = {
  /** Null exactly when `key` is. */
  readonly client: TheBusClient | null
  readonly key: string | null
  /** The stored key hasn't been read yet. */
  readonly loading: boolean
  /** Rejects, changing nothing, if the key can't be stored. */
  readonly setKey: (key: string) => Promise<void>
  /** Rejects, changing nothing, if the key can't be removed. */
  readonly clearKey: () => Promise<void>
}

const TheBusContext = createContext<TheBus | null>(null)

/** Holds the rider's API key and the client that uses it. */
export function TheBusProvider({
  children,
  storage,
}: {
  children: ReactNode
  storage: ApiKeyStorage
}) {
  const [key, setKeyState] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let cancelled = false
    void storage.load().then(stored => {
      if (cancelled) return
      setKeyState(stored)
      setLoading(false)
    })
    return () => {
      cancelled = true
    }
  }, [storage])

  // A new key also gets a new cache, so nothing fetched with the old one stays.
  const client = useMemo(
    () => (key === null ? null : withCache(createTheBusClient({ appId: key }))),
    [key],
  )

  const setKey = useCallback(
    async (next: string) => {
      await storage.save(next)
      setKeyState(next)
    },
    [storage],
  )

  const clearKey = useCallback(async () => {
    await storage.clear()
    setKeyState(null)
  }, [storage])

  const value = useMemo(
    () => ({ client, key, loading, setKey, clearKey }),
    [client, key, loading, setKey, clearKey],
  )

  return <TheBusContext value={value}>{children}</TheBusContext>
}

export function useTheBus(): TheBus {
  const theBus = useContext(TheBusContext)
  if (theBus === null) {
    throw new Error("useTheBus must be used inside a TheBusProvider")
  }
  return theBus
}
