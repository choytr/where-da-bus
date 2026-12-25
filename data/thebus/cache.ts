import type { RequestOptions, TheBusClient } from "./client"
import type { ArrivalBoard, Fleet, Result } from "./types"

// Shorter than the time between polls, so a poll always gets new data.
const KEEP_MS = 30_000

/**
 * Shares replies between screens: callers that ask for the same thing at the
 * same time get one request, and a new reply is reused for a short while.
 */
export function withCache(
  client: TheBusClient,
  { keepMs = KEEP_MS, now = Date.now } = {},
): TheBusClient {
  const boards = shared<ArrivalBoard>(
    (stopCode, signal) => client.arrivals(stopCode, { signal }),
    { keepMs, now },
  )
  const fleets = shared<Fleet>((_, signal) => client.vehicles({ signal }), {
    keepMs,
    now,
  })
  return { arrivals: boards, vehicles: options => fleets("all", options) }
}

type Request<T> = {
  readonly result: Promise<Result<T>>
  readonly controller: AbortController
  waiting: number
}

/** Wraps `load`, so that each key is only loaded when it has to be. */
function shared<T>(
  load: (key: string, signal: AbortSignal) => Promise<Result<T>>,
  { keepMs, now }: { keepMs: number; now: () => number },
) {
  const kept = new Map<string, { result: Result<T>; at: number }>()
  const requests = new Map<string, Request<T>>()

  function start(key: string): Request<T> {
    const controller = new AbortController()
    const send = async () => {
      const result = await load(key, controller.signal)
      if (result.ok) kept.set(key, { result, at: now() })
      forget(request)
      return result
    }
    const request: Request<T> = { result: send(), controller, waiting: 0 }
    requests.set(key, request)
    return request

    // By now the key may have a newer request.
    function forget(done: Request<T>) {
      if (requests.get(key) === done) requests.delete(key)
    }
  }

  return async (
    key: string,
    { signal, fresh = false }: RequestOptions = {},
  ): Promise<Result<T>> => {
    const hit = kept.get(key)
    if (hit !== undefined && !fresh && now() - hit.at < keepMs) {
      return hit.result
    }
    kept.delete(key)

    const request = requests.get(key) ?? start(key)
    request.waiting += 1
    // Only cancels once nobody is waiting for it any more.
    const leave = () => {
      request.waiting -= 1
      if (request.waiting > 0) return
      if (requests.get(key) === request) requests.delete(key)
      request.controller.abort()
    }
    signal?.addEventListener("abort", leave, { once: true })
    try {
      return await request.result
    } finally {
      signal?.removeEventListener("abort", leave)
    }
  }
}
