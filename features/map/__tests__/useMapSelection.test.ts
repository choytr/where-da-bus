import { act, renderHook } from "@testing-library/react-native"
import { aStop } from "@/testing/gtfs"
import { useMapSelection } from "../useMapSelection"

const JUST_BEFORE = 349
const REST = 1

async function setup() {
  const { result } = await renderHook(() => useMapSelection())
  type Hook = typeof result.current
  return {
    mode: () => result.current.selection.mode,
    selection: () => result.current.selection,
    run: (change: (hook: Hook) => void) =>
      act(async () => change(result.current)),
  }
}
const wait = (ms: number) =>
  act(async () => {
    jest.advanceTimersByTime(ms)
  })

beforeEach(() => jest.useFakeTimers())
afterEach(() => jest.useRealTimers())

it("changes at once when nothing is going on", async () => {
  const { run, mode } = await setup()
  await run(map => map.showRoute({ routeId: "2" }))
  expect(mode()).toEqual({ routeId: "2", directionIndex: 0 })
})

it("waits with another route until the first is on the map", async () => {
  const { run, mode } = await setup()
  await run(map => map.showRoute({ routeId: "2" }))
  await run(map => map.leaveRoute())
  await wait(JUST_BEFORE)
  expect(mode()?.routeId).toBe("2")
  await wait(REST)
  expect(mode()).toBeNull()
})

it("only makes the last of the changes that had to wait", async () => {
  const { run, mode } = await setup()
  await run(map => map.showRoute({ routeId: "2" }))
  await run(map => map.leaveRoute())
  await run(map => map.showRoute({ routeId: "8" }))
  await wait(JUST_BEFORE + REST)
  expect(mode()?.routeId).toBe("8")
  // This one also takes its time on the map.
  await run(map => map.leaveRoute())
  expect(mode()?.routeId).toBe("8")
})

it("forgets a change that waits when the route on the map is picked", async () => {
  const { run, mode } = await setup()
  await run(map => map.showRoute({ routeId: "2" }))
  await run(map => map.leaveRoute())
  await run(map => map.showRoute({ routeId: "2" }))
  await wait(JUST_BEFORE + REST)
  expect(mode()?.routeId).toBe("2")
})

it("ignores a flip that comes too soon", async () => {
  const { run, mode } = await setup()
  await run(map => map.showRoute({ routeId: "2" }))
  await wait(JUST_BEFORE)
  await run(map => map.flipRoute())
  await wait(REST)
  expect(mode()?.directionIndex).toBe(0)

  await run(map => map.flipRoute())
  expect(mode()?.directionIndex).toBe(1)
  await run(map => map.flipRoute())
  await wait(JUST_BEFORE + REST)
  expect(mode()?.directionIndex).toBe(1)
})

it("never waits to select a stop", async () => {
  const { run, selection } = await setup()
  await run(map => map.showRoute({ routeId: "2" }))
  await run(map => map.selectStop(aStop("5")))
  expect(selection().stop?.stop_id).toBe("5")
})
