import { withCache } from "@/data/thebus/cache"
import type { TheBusClient } from "@/data/thebus/client"
import type { ArrivalBoard, Result } from "@/data/thebus/types"
import { aFleet } from "@/testing/thebus"

function board(stopCode: string): Result<ArrivalBoard> {
  return {
    ok: true,
    data: {
      stopCode,
      serverTime: new Date("2026-08-02T22:00:00Z"),
      receivedAt: new Date("2026-08-02T22:00:01Z"),
      arrivals: [],
    },
  }
}

const unreachable: Result<ArrivalBoard> = {
  ok: false,
  failure: { kind: "unreachable" },
}

function controllable() {
  const calls: {
    stopCode: string
    signal: AbortSignal | undefined
    settle: (result: Result<ArrivalBoard>) => void
  }[] = []

  const client: TheBusClient = {
    arrivals: (stopCode, options) =>
      new Promise<Result<ArrivalBoard>>(resolve => {
        calls.push({ stopCode, signal: options?.signal, settle: resolve })
      }),
    vehicles: () => {
      throw new Error("controllable() does not serve the fleet endpoint")
    },
  }

  const call = (index: number) => {
    const found = calls[index]
    if (found === undefined) {
      throw new Error(
        `expected at least ${index + 1} call(s), saw ${calls.length}`,
      )
    }
    return found
  }

  return { client, calls, call }
}

describe("withCache", () => {
  it("makes one request for two callers asking at the same time", async () => {
    const { client, calls, call } = controllable()
    const cached = withCache(client)

    const first = cached.arrivals("596")
    const second = cached.arrivals("596")
    expect(calls).toHaveLength(1)

    call(0).settle(board("596"))
    expect(await first).toEqual(await second)
  })

  it("does not coalesce different stops", async () => {
    const { client, calls } = controllable()
    const cached = withCache(client)

    void cached.arrivals("596")
    void cached.arrivals("4544")

    expect(calls.map(c => c.stopCode)).toEqual(["596", "4544"])
  })

  it("serves a second caller from cache within the TTL", async () => {
    const { client, calls, call } = controllable()
    let clock = 1_000
    const cached = withCache(client, { keepMs: 30_000, now: () => clock })

    const first = cached.arrivals("596")
    call(0).settle(board("596"))
    await first

    clock += 29_000
    await cached.arrivals("596")

    expect(calls).toHaveLength(1)
  })

  it("requests again once the TTL has passed", async () => {
    const { client, calls, call } = controllable()
    let clock = 1_000
    const cached = withCache(client, { keepMs: 30_000, now: () => clock })

    const first = cached.arrivals("596")
    call(0).settle(board("596"))
    await first

    clock += 30_000
    void cached.arrivals("596")

    expect(calls).toHaveLength(2)
  })

  it("never caches a failure", async () => {
    const { client, calls, call } = controllable()
    const cached = withCache(client, { keepMs: 30_000, now: () => 1_000 })

    const first = cached.arrivals("596")
    call(0).settle(unreachable)
    expect(await first).toEqual(unreachable)

    void cached.arrivals("596")
    expect(calls).toHaveLength(2)
  })

  it("bypasses the cache when the caller asks for fresh data", async () => {
    const { client, calls, call } = controllable()
    const cached = withCache(client, { keepMs: 30_000, now: () => 1_000 })

    const first = cached.arrivals("596")
    call(0).settle(board("596"))
    await first

    void cached.arrivals("596", { fresh: true })
    expect(calls).toHaveLength(2)
  })

  it("drops the cached copy for everyone when one caller asks for fresh data", async () => {
    const { client, calls, call } = controllable()
    const cached = withCache(client, { keepMs: 30_000, now: () => 1_000 })

    const first = cached.arrivals("596")
    call(0).settle(board("596"))
    await first

    const refreshed = cached.arrivals("596", { fresh: true })
    call(1).settle(board("596"))
    await refreshed

    void cached.arrivals("596")
    expect(calls).toHaveLength(2)
  })

  it("keeps the request alive when one of two callers aborts", async () => {
    const { client, call } = controllable()
    const cached = withCache(client)
    const leaving = new AbortController()

    const staying = cached.arrivals("596")
    const going = cached.arrivals("596", { signal: leaving.signal })

    leaving.abort()
    expect(call(0).signal?.aborted).toBe(false)

    call(0).settle(board("596"))
    expect(await staying).toEqual(board("596"))
    await going
  })

  it("cancels the request once every caller has aborted", async () => {
    const { client, call } = controllable()
    const cached = withCache(client)
    const first = new AbortController()
    const second = new AbortController()

    void cached.arrivals("596", { signal: first.signal })
    void cached.arrivals("596", { signal: second.signal })

    first.abort()
    expect(call(0).signal?.aborted).toBe(false)

    second.abort()
    expect(call(0).signal?.aborted).toBe(true)
  })

  it("does not hand a new caller the failure of a request everyone else abandoned", async () => {
    const { client, calls, call } = controllable()
    const cached = withCache(client)

    const leaving = new AbortController()
    const abandoned = cached.arrivals("596", { signal: leaving.signal })
    leaving.abort()
    expect(call(0).signal?.aborted).toBe(true)

    const arriving = cached.arrivals("596")
    expect(calls).toHaveLength(2)

    call(0).settle(unreachable)
    call(1).settle(board("596"))

    expect(await arriving).toEqual(board("596"))
    await abandoned
  })

  it("keeps sharing the new request when an abandoned one ends late", async () => {
    const { client, calls, call } = controllable()
    const cached = withCache(client)

    const leaving = new AbortController()
    const abandoned = cached.arrivals("596", { signal: leaving.signal })
    leaving.abort()
    void cached.arrivals("596")
    call(0).settle(unreachable)
    await abandoned

    void cached.arrivals("596")
    expect(calls).toHaveLength(2)
  })

  it("shares the list of buses in the same way", async () => {
    const fleet = { ok: true, data: aFleet() } as const
    const vehicles = jest.fn(async () => fleet)
    let clock = 1_000
    const cached = withCache(
      { arrivals: jest.fn(), vehicles },
      { keepMs: 30_000, now: () => clock },
    )

    await Promise.all([cached.vehicles(), cached.vehicles()])
    clock += 29_000
    expect(await cached.vehicles()).toBe(fleet)
    expect(vehicles).toHaveBeenCalledTimes(1)

    clock += 1_000
    await cached.vehicles()
    expect(vehicles).toHaveBeenCalledTimes(2)
  })

  it("starts a new request after the previous one has settled", async () => {
    const { client, calls, call } = controllable()
    const cached = withCache(client, { keepMs: 0, now: () => 1_000 })

    const first = cached.arrivals("596")
    call(0).settle(board("596"))
    await first

    void cached.arrivals("596")
    expect(calls).toHaveLength(2)
  })
})
