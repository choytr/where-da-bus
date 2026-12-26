import { act, renderHook, waitFor } from "@testing-library/react-native"
import { useQuery } from "@/lib/useQuery"
import { deferred } from "@/testing/deferred"

const renderQuery = (
  key: string | null,
  run: (key: string | null) => Promise<string>,
) =>
  renderHook(
    (current: { key: string | null }) =>
      useQuery(current.key, () => run(current.key)),
    { initialProps: { key } },
  )

it("asks again when the key changes, keeping the last answer meanwhile", async () => {
  const second = deferred<string>()
  const { result, rerender } = await renderQuery("a", async key =>
    key === "a" ? "first" : second.promise,
  )
  await waitFor(() => expect(result.current.data).toBe("first"))
  expect(result.current.status).toBe("ready")

  await rerender({ key: "b" })
  expect(result.current).toMatchObject({
    status: "loading",
    data: undefined,
    latest: "first",
  })

  await act(async () => second.resolve("second"))
  expect(result.current).toMatchObject({ status: "ready", data: "second" })
})

it("drops an answer that arrives after the key has changed", async () => {
  const slow = deferred<string>()
  const { result, rerender } = await renderQuery("slow", key =>
    key === "slow" ? slow.promise : Promise.resolve("quick"),
  )
  await rerender({ key: "quick" })
  await waitFor(() => expect(result.current.data).toBe("quick"))

  await act(async () => slow.resolve("late"))
  expect(result.current.data).toBe("quick")
})

it("asks nothing without a key", async () => {
  const run = jest.fn(async () => "never")
  const { result } = await renderQuery(null, run)
  expect(result.current.status).toBe("idle")
  expect(run).not.toHaveBeenCalled()
})

it("reports a failure, and reloads", async () => {
  const run = jest
    .fn<Promise<string>, []>()
    .mockRejectedValueOnce(new Error("broken"))
    .mockResolvedValue("fixed")
  const { result } = await renderQuery("a", run)
  await waitFor(() => expect(result.current.status).toBe("failed"))

  await act(async () => result.current.reload())
  await waitFor(() =>
    expect(result.current).toMatchObject({ status: "ready", data: "fixed" }),
  )
})

it("treats null as an answer", async () => {
  const { result } = await renderHook(() => useQuery("a", async () => null))
  await waitFor(() => expect(result.current.status).toBe("ready"))
  expect(result.current.data).toBeNull()
})
