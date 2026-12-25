import { useCallback, useEffect, useRef, useState } from "react"
import { AppState } from "react-native"
import { repeat } from "@/lib/schedule"
import type { RequestOptions } from "./client"
import type { ApiFailure, Result } from "./types"

export type LiveData<T> = {
  /** The last answer. Kept when a later request fails. */
  readonly data: T | null
  /** Why the last request failed, or null if it worked. */
  readonly failure: ApiFailure | null
  /** There is nothing to show yet, and a request is running. */
  readonly loading: boolean
  /** A request started by `refresh` is running. */
  readonly refreshing: boolean
  readonly refresh: () => void
}

type Load<T> = (options: RequestOptions) => Promise<Result<T>>
type Answer<T> = Pick<LiveData<T>, "data" | "failure">

const NO_ANSWER: Answer<never> = { data: null, failure: null }

/**
 * Loads data now, every `intervalMs`, and when the app comes back to the
 * foreground. `load` has to be memoized: a new one means a different question,
 * so the old answer is dropped. Null loads nothing.
 */
export function useLiveData<T>(
  load: Load<T> | null,
  intervalMs: number,
): LiveData<T> {
  const [state, setState] = useState<Answer<T> & { load: Load<T> | null }>({
    load,
    ...NO_ANSWER,
  })
  const [refreshed, setRefreshed] = useState<Load<T> | null>(null)
  const loadNow = useRef<(fresh: boolean) => Promise<void>>(async () => {})

  useEffect(() => {
    if (load === null) return
    let request = new AbortController()

    const run = async (fresh: boolean) => {
      request.abort()
      request = new AbortController()
      const { signal } = request
      const result = await load({ signal, fresh })
      if (signal.aborted) return
      setState(previous => ({
        load,
        data: result.ok
          ? result.data
          : previous.load === load
            ? previous.data
            : null,
        failure: result.ok ? null : result.failure,
      }))
    }
    loadNow.current = run

    let stopRepeating = () => {}
    const start = () => {
      stopRepeating()
      stopRepeating = repeat(() => void run(false), intervalMs)
      void run(false)
    }
    const stop = () => {
      stopRepeating()
      request.abort()
    }

    start()
    const subscription = AppState.addEventListener("change", status => {
      if (status === "active") start()
      else stop()
    })
    return () => {
      stop()
      subscription.remove()
    }
  }, [load, intervalMs])

  const refreshing = load !== null && refreshed === load
  const refresh = useCallback(() => {
    // Starting over on every tap would keep a slow request from finishing.
    if (load === null || refreshing) return
    setRefreshed(() => load)
    void loadNow
      .current(true)
      .finally(() =>
        setRefreshed((current: Load<T> | null) =>
          current === load ? null : current,
        ),
      )
  }, [load, refreshing])

  const { data, failure } = state.load === load ? state : NO_ANSWER
  const loading =
    load !== null && data === null && (failure === null || refreshing)
  return { data, failure, loading, refreshing, refresh }
}
