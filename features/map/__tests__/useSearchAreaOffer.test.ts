import { act, renderHook } from "@testing-library/react-native"
import type { Coords } from "@/lib/distance"
import { regionAround, type Region } from "../region"
import { useSearchAreaOffer } from "../useSearchAreaOffer"

const HOME = { lat: 21.3069, lon: -157.8583 }
const AT_HOME = regionAround(HOME, 1500)

/** The map after a move by a fraction of its width. */
const east = (screens: number): Region => ({
  ...AT_HOME,
  longitude: AT_HOME.longitude + screens * AT_HOME.longitudeDelta,
})

async function setup() {
  const { result, rerender } = await renderHook(
    ({ anchor }: { anchor: Coords }) => useSearchAreaOffer(anchor),
    { initialProps: { anchor: HOME } },
  )
  return {
    settle: (camera: Region, visible = 1) =>
      act(async () => result.current.onSettled(camera, visible)),
    moveAnchor: (anchor: Coords) => rerender({ anchor }),
    isOffered: () => result.current.isOffered,
  }
}

it("offers once the map is far enough from the anchor", async () => {
  const { settle, isOffered } = await setup()
  await settle(AT_HOME)
  await settle(east(0.2))
  expect(isOffered()).toBe(false)
  await settle(east(0.3))
  expect(isOffered()).toBe(true)
})

it("offers after a long wander that ends up where it began", async () => {
  const { settle, isOffered } = await setup()
  await settle(AT_HOME)
  for (let moves = 0; moves < 2; moves++) {
    await settle(east(0.2))
    await settle(east(-0.2))
  }
  expect(isOffered()).toBe(false)
  await settle(AT_HOME)
  expect(isOffered()).toBe(true)
})

it("keeps offering when the map comes back", async () => {
  const { settle, isOffered } = await setup()
  await settle(east(1))
  await settle(AT_HOME)
  expect(isOffered()).toBe(true)
})

it("starts over when the anchor moves", async () => {
  const { settle, moveAnchor, isOffered } = await setup()
  await settle(east(1))
  await moveAnchor({ lat: AT_HOME.latitude, lon: east(1).longitude })
  expect(isOffered()).toBe(false)
  await settle(east(1))
  expect(isOffered()).toBe(false)
})

it("goes by the part of the map above the sheet", async () => {
  const { settle, isOffered } = await setup()
  await settle(regionAround(HOME, 1500, 0.5), 0.5)
  expect(isOffered()).toBe(false)
})
