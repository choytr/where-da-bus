import { schedule } from "@/lib/schedule"
import { parseArrivals } from "./parseArrivals"
import { parseVehicles } from "./parseVehicles"
import type { ArrivalBoard, Fleet, Result } from "./types"

export type RequestOptions = {
  readonly signal?: AbortSignal
  /** Skips any cached answer. */
  readonly fresh?: boolean
}

/** TheBus's live API. Never rejects: failures are part of the result. */
export type TheBusClient = {
  readonly arrivals: (
    stopCode: string,
    options?: RequestOptions,
  ) => Promise<Result<ArrivalBoard>>
  readonly vehicles: (options?: RequestOptions) => Promise<Result<Fleet>>
}

export type HttpResponse = {
  readonly ok: boolean
  readonly status: number
  readonly headers: { get: (name: string) => string | null }
  readonly text: () => Promise<string>
}

export type TheBusClientConfig = {
  readonly appId: string
  readonly baseUrl?: string
  readonly timeoutMs?: number
  readonly retryDelayMs?: number
  readonly fetch?: (
    url: string,
    init?: { signal?: AbortSignal },
  ) => Promise<HttpResponse>
}

const ATTEMPTS = 2

const UNREACHABLE: Result<never> = {
  ok: false,
  failure: { kind: "unreachable" },
}

export function createTheBusClient({
  appId,
  baseUrl = "https://api.thebus.org",
  timeoutMs = 15_000,
  retryDelayMs = 1_000,
  fetch = globalThis.fetch,
}: TheBusClientConfig): TheBusClient {
  /** Fetches once. "retry" means that another try might work. */
  async function fetchOnce(
    url: string,
    signal: AbortSignal | undefined,
    isUsable: (response: HttpResponse) => boolean,
  ): Promise<{ body: string } | "retry" | "refused"> {
    const controller = new AbortController()
    const abort = () => controller.abort()
    signal?.addEventListener("abort", abort)
    const cancelTimeout = schedule(abort, timeoutMs)
    try {
      const response = await fetch(url, { signal: controller.signal })
      if (response.ok && isUsable(response)) {
        return { body: await response.text() }
      }
      const isOurFault = response.status >= 400 && response.status < 500
      return isOurFault ? "refused" : "retry"
    } catch {
      return "retry"
    } finally {
      cancelTimeout()
      signal?.removeEventListener("abort", abort)
    }
  }

  async function get(
    path: string,
    signal: AbortSignal | undefined,
    isUsable: (response: HttpResponse) => boolean = () => true,
  ): Promise<string | null> {
    for (let attempt = 1; !signal?.aborted; attempt += 1) {
      const reply = await fetchOnce(baseUrl + path, signal, isUsable)
      if (typeof reply === "object") return reply.body
      if (reply === "refused" || attempt === ATTEMPTS) return null
      await new Promise<void>(resolve => schedule(resolve, retryDelayMs))
    }
    return null
  }

  const key = encodeURIComponent(appId)

  return {
    async arrivals(stopCode, { signal } = {}) {
      const stop = encodeURIComponent(stopCode)
      const body = await get(
        `/arrivalsJSON/?key=${key}&stop=${stop}`,
        signal,
        // The server's own error pages arrive as HTML with a 200.
        response => /json/.test(response.headers.get("content-type") ?? ""),
      )
      if (body === null) return UNREACHABLE
      try {
        return parseArrivals(JSON.parse(body), new Date())
      } catch {
        return { ok: false, failure: { kind: "malformed" } }
      }
    },

    async vehicles({ signal } = {}) {
      const body = await get(`/vehicle/?key=${key}`, signal)
      return body === null ? UNREACHABLE : parseVehicles(body, new Date())
    },
  }
}
