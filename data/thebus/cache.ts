import type { TheBusClient } from "./client"
import type { ArrivalBoard, Result } from "./types"

// Shorter than the time between polls, so a poll always gets new data.
const KEEP_MS = 30_000

type Request = {
  readonly result: Promise<Result<ArrivalBoard>>
  readonly controller: AbortController
  waiting: number
}

/**
 * Shares arrival boards between screens: callers that ask for the same stop at
 * the same time get one request, and a new board is reused for a short while.
 */
export function withCache(
  client: TheBusClient,
  { keepMs = KEEP_MS, now = Date.now } = {},
): TheBusClient {
  const kept = new Map<string, { result: Result<ArrivalBoard>; at: number }>()
  const requests = new Map<string, Request>()

  function start(stopCode: string): Request {
    const controller = new AbortController()
    const send = async () => {
      const { signal } = controller
      const result = await client.arrivals(stopCode, { signal })
      if (result.ok) kept.set(stopCode, { result, at: now() })
      finish(request)
      return result
    }
    const request: Request = { result: send(), controller, waiting: 0 }
    requests.set(stopCode, request)
    return request

    // By now the stop may have a newer request.
    function finish(done: Request) {
      if (requests.get(stopCode) === done) requests.delete(stopCode)
    }
  }

  return {
    vehicles: options => client.vehicles(options),

    async arrivals(stopCode, { signal, fresh = false } = {}) {
      const hit = kept.get(stopCode)
      if (hit !== undefined && !fresh && now() - hit.at < keepMs) {
        return hit.result
      }
      kept.delete(stopCode)

      const request = requests.get(stopCode) ?? start(stopCode)
      request.waiting += 1
      // Only cancels once nobody is waiting for it any more.
      const leave = () => {
        request.waiting -= 1
        if (request.waiting > 0) return
        if (requests.get(stopCode) === request) requests.delete(stopCode)
        request.controller.abort()
      }
      signal?.addEventListener("abort", leave, { once: true })
      try {
        return await request.result
      } finally {
        signal?.removeEventListener("abort", leave)
      }
    },
  }
}
