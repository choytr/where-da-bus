import { readFileSync } from "node:fs"
import { join } from "node:path"
import { createTheBusClient, type HttpResponse } from "@/data/thebus/client"

const APP_ID = "test-app-id-0000"

const json = (body: unknown, status = 200): HttpResponse => ({
  ok: status >= 200 && status < 300,
  status,
  headers: {
    get: name =>
      name.toLowerCase() === "content-type" ? "application/json" : null,
  },
  text: async () => JSON.stringify(body),
})

const NOT_FOUND_BODY = readFileSync(
  join(__dirname, "fixtures/not-found.html"),
  "utf8",
)

const html = (status: number): HttpResponse => ({
  ok: status >= 200 && status < 300,
  status,
  headers: {
    get: name => (name.toLowerCase() === "content-type" ? "text/html" : null),
  },
  text: async () => NOT_FOUND_BODY,
})

const board = {
  stop: "45",
  timestamp: "8/1/2026 10:35:40 PM",
  arrivals: [
    {
      id: "1",
      trip: "t",
      route: "2",
      headsign: "WAIKIKI",
      direction: "Westbound",
      vehicle: "240",
      estimated: "1",
      stopTime: "10:45 PM",
      date: "8/1/2026",
      latitude: "21.29965",
      longitude: "-157.85314",
      shape: "s",
      canceled: "0",
    },
  ],
}

describe("createTheBusClient", () => {
  it("asks the HTTPS host for the stop, with the key attached", async () => {
    const calls: string[] = []
    const client = createTheBusClient({
      appId: APP_ID,
      fetch: async url => {
        calls.push(url)
        return json(board)
      },
    })

    await client.arrivals("45")

    expect(calls).toHaveLength(1)
    expect(calls[0]).toMatch(/^https:\/\/api\.thebus\.org\/arrivalsJSON\/\?/)
    expect(calls[0]).toContain(`key=${APP_ID}`)
    expect(calls[0]).toContain("stop=45")
  })

  it("percent-encodes a stop code rather than pasting it into the URL", async () => {
    const calls: string[] = []
    const client = createTheBusClient({
      appId: APP_ID,
      fetch: async url => {
        calls.push(url)
        return json(board)
      },
    })

    await client.arrivals("4 5&key=other")

    expect(calls[0]).toContain("stop=4%205%26key%3Dother")
  })

  it("retries when the connection drops halfway through a reply", async () => {
    let attempts = 0
    const client = createTheBusClient({
      appId: APP_ID,
      retryDelayMs: 0,
      fetch: async () => {
        attempts += 1
        if (attempts > 1) return json(board)
        return {
          ...json(board),
          text: () => Promise.reject(new Error("connection lost")),
        }
      },
    })

    expect(await client.arrivals("45")).toMatchObject({ ok: true })
    expect(attempts).toBe(2)
  })

  it("returns a parsed board on success", async () => {
    const client = createTheBusClient({
      appId: APP_ID,
      fetch: async () => json(board),
    })

    const result = await client.arrivals("45")

    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.data.stopCode).toBe("45")
    expect(result.data.arrivals).toHaveLength(1)
    expect(result.data.arrivals[0]?.estimate).toBe("live")
  })

  it("reads an error body even though it arrives as HTTP 200", async () => {
    const client = createTheBusClient({
      appId: APP_ID,
      fetch: async () =>
        json({ errorMessage: "Invalid or unspecified stop ID" }),
    })

    const result = await client.arrivals("45")

    expect(result).toEqual({
      ok: false,
      failure: { kind: "api", message: "Invalid or unspecified stop ID" },
    })
  })

  it("reports a rejected key as unauthorized, all the way through the client", async () => {
    const client = createTheBusClient({
      appId: "not-a-registered-key",
      fetch: async () =>
        json({ errorMessage: "Invalid or unspecified API key" }),
    })

    const result = await client.arrivals("45")

    expect(result).toEqual({ ok: false, failure: { kind: "unauthorized" } })
  })

  it("does not retry an API error, which is a definitive answer", async () => {
    let attempts = 0
    const client = createTheBusClient({
      appId: APP_ID,
      fetch: async () => {
        attempts += 1
        return json({ errorMessage: "Invalid or unspecified stop ID" })
      },
    })

    await client.arrivals("45")

    expect(attempts).toBe(1)
  })

  it("treats a 404 HTML page as unreachable rather than crashing on the parse", async () => {
    let attempts = 0
    const client = createTheBusClient({
      appId: APP_ID,
      retryDelayMs: 0,
      fetch: async () => {
        attempts += 1
        return html(404)
      },
    })

    const result = await client.arrivals("45")

    expect(result).toEqual({ ok: false, failure: { kind: "unreachable" } })
    expect(attempts).toBe(1)
  })

  it("retries a 5xx, which may pass, before calling it unreachable", async () => {
    let attempts = 0
    const client = createTheBusClient({
      appId: APP_ID,
      retryDelayMs: 0,
      fetch: async () => {
        attempts += 1
        return html(503)
      },
    })

    expect(await client.arrivals("45")).toEqual({
      ok: false,
      failure: { kind: "unreachable" },
    })
    expect(attempts).toBe(2)
  })

  it("treats a JSON 200 that is not a board as malformed, not as an outage", async () => {
    const client = createTheBusClient({
      appId: APP_ID,
      fetch: async () => json({ unexpected: true }),
    })

    expect(await client.arrivals("45")).toEqual({
      ok: false,
      failure: { kind: "malformed" },
    })
  })

  it("retries a dropped request once, and succeeds on the retry", async () => {
    let attempts = 0
    const client = createTheBusClient({
      appId: APP_ID,
      retryDelayMs: 0,
      fetch: async () => {
        attempts += 1
        if (attempts === 1) throw new Error("network request failed")
        return json(board)
      },
    })

    const result = await client.arrivals("45")

    expect(attempts).toBe(2)
    expect(result.ok).toBe(true)
  })

  it("gives up as unreachable when every attempt drops", async () => {
    let attempts = 0
    const client = createTheBusClient({
      appId: APP_ID,
      retryDelayMs: 0,
      fetch: async () => {
        attempts += 1
        throw new Error("network request failed")
      },
    })

    const result = await client.arrivals("45")

    expect(attempts).toBe(2)
    expect(result).toEqual({ ok: false, failure: { kind: "unreachable" } })
  })

  it("stops immediately when the caller aborts, without retrying", async () => {
    const controller = new AbortController()
    let attempts = 0
    const client = createTheBusClient({
      appId: APP_ID,
      retryDelayMs: 0,
      fetch: async () => {
        attempts += 1
        controller.abort()
        throw new Error("Aborted")
      },
    })

    const result = await client.arrivals("45", { signal: controller.signal })

    expect(attempts).toBe(1)
    expect(result).toEqual({ ok: false, failure: { kind: "unreachable" } })
  })

  it("never puts the key in a failure it hands back", async () => {
    const client = createTheBusClient({
      appId: APP_ID,
      retryDelayMs: 0,
      fetch: async () => {
        throw new Error(
          `request to https://api.thebus.org/?key=${APP_ID} failed`,
        )
      },
    })

    const result = await client.arrivals("45")

    expect(JSON.stringify(result)).not.toContain(APP_ID)
  })

  it("abandons a request that never answers", async () => {
    jest.useFakeTimers()
    try {
      const client = createTheBusClient({
        appId: APP_ID,
        timeoutMs: 10_000,
        retryDelayMs: 0,
        fetch: (_url, init) =>
          new Promise((_resolve, reject) => {
            init?.signal?.addEventListener("abort", () =>
              reject(new Error("Aborted")),
            )
          }),
      })

      const pending = client.arrivals("45")
      await jest.advanceTimersByTimeAsync(30_000)

      expect(await pending).toEqual({
        ok: false,
        failure: { kind: "unreachable" },
      })
    } finally {
      jest.useRealTimers()
    }
  })
})

describe("createTheBusClient.vehicles", () => {
  const FLEET = readFileSync(join(__dirname, "fixtures/vehicles.xml"), "utf8")

  const xml = (body: string, status = 200): HttpResponse => ({
    ok: status >= 200 && status < 300,
    status,
    headers: { get: () => "text/xml" },
    text: async () => body,
  })

  it("asks for the whole fleet, with the key and nothing else", async () => {
    const calls: string[] = []
    const client = createTheBusClient({
      appId: APP_ID,
      fetch: async url => {
        calls.push(url)
        return xml(FLEET)
      },
    })

    await client.vehicles()

    expect(calls).toEqual([`https://api.thebus.org/vehicle/?key=${APP_ID}`])
  })

  it("returns the parsed fleet", async () => {
    const client = createTheBusClient({
      appId: APP_ID,
      fetch: async () => xml(FLEET),
    })

    const result = await client.vehicles()

    expect(result.ok).toBe(true)
    if (result.ok) expect(result.data.vehicles.length).toBeGreaterThan(0)
  })

  it("reads a rejected key out of the body of a 200", async () => {
    const client = createTheBusClient({
      appId: APP_ID,
      fetch: async () =>
        xml("<errorMessage>Invalid or unspecified API key</errorMessage>"),
    })

    expect(await client.vehicles()).toEqual({
      ok: false,
      failure: { kind: "unauthorized" },
    })
  })

  it("reads a 404 HTML page as malformed rather than trusting a header", async () => {
    const client = createTheBusClient({
      appId: APP_ID,
      fetch: async () => html(200),
    })

    expect(await client.vehicles()).toEqual({
      ok: false,
      failure: { kind: "malformed" },
    })
  })

  it("is unreachable when the request never answers", async () => {
    const client = createTheBusClient({
      appId: APP_ID,
      retryDelayMs: 0,
      fetch: async () => {
        throw new Error("offline")
      },
    })

    expect(await client.vehicles()).toEqual({
      ok: false,
      failure: { kind: "unreachable" },
    })
  })

  it("tries again after a 5xx, and not after a 4xx", async () => {
    let fiveHundreds = 0
    const onFiveHundred = createTheBusClient({
      appId: APP_ID,
      retryDelayMs: 0,
      fetch: async () => {
        fiveHundreds += 1
        return xml("", 503)
      },
    })
    await onFiveHundred.vehicles()

    let fourHundreds = 0
    const onFourHundred = createTheBusClient({
      appId: APP_ID,
      retryDelayMs: 0,
      fetch: async () => {
        fourHundreds += 1
        return xml("", 404)
      },
    })
    await onFourHundred.vehicles()

    expect(fiveHundreds).toBe(2)
    expect(fourHundreds).toBe(1)
  })
})
