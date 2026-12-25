import { serviceNotice } from "@/features/arrivals/notices"
import { aStop } from "@/testing/gtfs"

const ending = aStop("55", { last_service: "20261205" })
const NOON = "T22:00:00.000Z"

it("says nothing about a stop in the newest schedule, or an unknown one", () => {
  const now = new Date(`2026-12-05${NOON}`)
  expect(serviceNotice(aStop("596"), now)).toBeNull()
  expect(serviceNotice(null, now)).toBeNull()
})

it.each([
  ["2026-11-24", "Last day of service: 5 December 2026."],
  ["2026-12-05", "Last day of service: 5 December 2026."],
  ["2026-12-06", "No service since 5 December 2026."],
])("on %s, says %s", (day, text) => {
  expect(serviceNotice(ending, new Date(day + NOON))).toBe(text)
})
