import { useCallback, useEffect, useEffectEvent, useState } from "react"

export type Query<T> = {
  /** "idle" means there is nothing to ask, because the key is null. */
  readonly status: "idle" | "loading" | "ready" | "failed"
  /** The answer for the current key. */
  readonly data: T | undefined
  /** The newest answer, to keep showing until the next one. Not after null. */
  readonly latest: T | undefined
  readonly reload: () => void
}

/**
 * Runs an async read whenever `key` changes, and drops answers that arrive too
 * late. `run` can be a new function on every render, so `key` has to cover
 * everything it reads.
 */
export function useQuery<T>(
  key: string | null,
  run: (key: string) => Promise<T>,
): Query<T> {
  const [answer, setAnswer] = useState<{ key: string; data: T } | null>(null)
  const [failedKey, setFailedKey] = useState<string | null>(null)
  const [attempt, setAttempt] = useState(0)
  const ask = useEffectEvent(run)

  if (key === null && answer !== null) setAnswer(null)

  useEffect(() => {
    if (key === null) return
    let wanted = true
    ask(key).then(
      data => {
        if (!wanted) return
        setAnswer({ key, data })
        setFailedKey(null)
      },
      () => {
        if (wanted) setFailedKey(key)
      },
    )
    return () => {
      wanted = false
    }
  }, [key, attempt])

  const reload = useCallback(() => {
    setFailedKey(null)
    setAttempt(current => current + 1)
  }, [])

  const current = answer !== null && answer.key === key ? answer : null
  const status =
    key === null
      ? "idle"
      : failedKey === key
        ? "failed"
        : current === null
          ? "loading"
          : "ready"
  return { status, data: current?.data, latest: answer?.data, reload }
}
