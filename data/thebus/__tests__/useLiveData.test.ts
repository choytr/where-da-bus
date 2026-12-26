import { act, cleanup, renderHook } from "@testing-library/react-native"
import type { RequestOptions } from "@/data/thebus/client"
import type { Result } from "@/data/thebus/types"
import { useLiveData } from "@/data/thebus/useLiveData"
import { mockAppState } from "@/testing/appState"
import { deferred } from "@/testing/deferred"
import { UNREACHABLE, ok } from "@/testing/thebus"

const POLL_MS = 60_000

type Load = (options: RequestOptions) => Promise<Result<string>>

const loader = (...results: Result<string>[]) => {
  const load = jest.fn<Promise<Result<string>>, [RequestOptions]>()
  for (const result of results) load.mockResolvedValueOnce(result)
  return load.mockImplementation(() => new Promise(() => {}))
}

const render = (load: Load | null) =>
  renderHook(
    (props: { load: Load | null }) => useLiveData(props.load, POLL_MS),
    { initialProps: { load } },
  )

const wait = (ms: number) =>
  act(async () => {
    jest.advanceTimersByTime(ms)
  })

const signalOf = (load: jest.Mock<unknown, [RequestOptions]>, call: number) =>
  load.mock.calls[call]?.[0].signal

let goTo: ReturnType<typeof mockAppState>

beforeEach(() => {
  jest.useFakeTimers()
  goTo = mockAppState()
})

afterEach(async () => {
  // Before real timers return, or a mounted hook would keep polling.
  await cleanup()
  jest.restoreAllMocks()
  jest.useRealTimers()
})

it("goes from loading to an answer", async () => {
  const first = deferred<Result<string>>()
  const { result } = await render(() => first.promise)
  expect(result.current).toMatchObject({ data: null, loading: true })

  await act(async () => first.resolve(ok("board")))
  expect(result.current).toMatchObject({
    data: "board",
    failure: null,
    loading: false,
  })
})

it("reports a failure when there is nothing older to show", async () => {
  const { result } = await render(loader(UNREACHABLE))
  expect(result.current).toMatchObject({
    data: null,
    failure: { kind: "unreachable" },
    loading: false,
  })
})

it("keeps the last answer through a failure, until the next one works", async () => {
  const { result } = await render(
    loader(ok("first"), UNREACHABLE, ok("second")),
  )

  await wait(POLL_MS)
  expect(result.current).toMatchObject({
    data: "first",
    failure: { kind: "unreachable" },
  })

  await wait(POLL_MS)
  expect(result.current).toMatchObject({ data: "second", failure: null })
})

it("cancels a request that is still running when the next one starts", async () => {
  const load = loader()
  await render(load)
  await wait(POLL_MS)

  expect(load).toHaveBeenCalledTimes(2)
  expect(signalOf(load, 0)?.aborted).toBe(true)
  expect(signalOf(load, 1)?.aborted).toBe(false)
})

it("stops for good when unmounted", async () => {
  const load = loader()
  const { unmount } = await render(load)
  await unmount()

  expect(signalOf(load, 0)?.aborted).toBe(true)
  await wait(POLL_MS * 3)
  expect(load).toHaveBeenCalledTimes(1)
})

describe("in the background", () => {
  it("doesn't load, and loads at once when the app comes back", async () => {
    const load = loader(ok("a"), ok("b"), ok("c"))
    await render(load)

    await goTo("background")
    await wait(POLL_MS * 3)
    expect(load).toHaveBeenCalledTimes(1)

    await goTo("active")
    expect(load).toHaveBeenCalledTimes(2)
    await wait(POLL_MS)
    expect(load).toHaveBeenCalledTimes(3)
  })

  it("cancels the running request, without showing it as a failure", async () => {
    const load = loader()
    const { result } = await render(load)
    await goTo("background")

    expect(signalOf(load, 0)?.aborted).toBe(true)
    expect(result.current).toMatchObject({ failure: null, loading: true })
  })
})

describe("refresh", () => {
  it("asks for a fresh answer, and says so while it does", async () => {
    const second = deferred<Result<string>>()
    const load = loader(ok("old")).mockReturnValueOnce(second.promise)
    const { result } = await render(load)

    await act(async () => result.current.refresh())
    expect(load).toHaveBeenLastCalledWith(
      expect.objectContaining({ fresh: true }),
    )
    expect(result.current).toMatchObject({
      data: "old",
      refreshing: true,
      loading: false,
    })

    await act(async () => second.resolve(ok("new")))
    expect(result.current).toMatchObject({ data: "new", refreshing: false })
  })

  it("shows loading again when there is nothing else to show", async () => {
    const load = loader(UNREACHABLE)
    const { result } = await render(load)

    await act(async () => result.current.refresh())
    expect(result.current.loading).toBe(true)
  })

  it("doesn't start over when asked twice", async () => {
    const load = loader(UNREACHABLE)
    const { result } = await render(load)

    await act(async () => result.current.refresh())
    await act(async () => result.current.refresh())
    expect(load).toHaveBeenCalledTimes(2)
    expect(signalOf(load, 1)?.aborted).toBe(false)
  })
})

describe("with a new question", () => {
  it("drops the old answer at once", async () => {
    const { result, rerender } = await render(loader(ok("stop 1")))
    await rerender({ load: loader() })
    expect(result.current).toMatchObject({ data: null, loading: true })
  })

  it("ignores a late reply to the old one", async () => {
    const late = deferred<Result<string>>()
    const { result, rerender } = await render(() => late.promise)
    await rerender({ load: loader(ok("stop 2")) })

    await act(async () => late.resolve(ok("stop 1")))
    expect(result.current.data).toBe("stop 2")
  })
})

it("loads nothing without a question", async () => {
  const { result, rerender } = await render(null)
  expect(result.current).toMatchObject({ data: null, loading: false })

  const load = loader(ok("fleet"))
  await rerender({ load })
  expect(result.current.data).toBe("fleet")

  await rerender({ load: null })
  expect(result.current.data).toBeNull()
  expect(signalOf(load, 0)?.aborted).toBe(true)
})
