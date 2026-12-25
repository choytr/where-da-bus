import { aVehicle } from "@/testing/thebus"
import { adherenceOf } from "../adherence"
import { busDetail, describeAdherence, describeSilence } from "../busDetail"

it("says which bus it is, how it runs, and how old its position is", () => {
  const vehicle = aVehicle({ number: "252", adherence: -7 })
  expect(busDetail({ vehicle, silentMs: 90_000 })).toEqual([
    "252",
    "7 min behind",
    "here 1 min ago",
  ])
})

it.each([
  [-5, "late", "5 min behind"],
  [-4, "onTime", "On time"],
  [0, "onTime", "On time"],
  [1, "onTime", "On time"],
  [2, "early", "2 min ahead"],
  [null, "unknown", "Not reporting"],
])("calls an adherence of %p %s, or %s", (minutes, adherence, text) => {
  expect(adherenceOf(minutes)).toBe(adherence)
  expect(describeAdherence(minutes)).toBe(text)
})

it.each([
  [0, "here now"],
  [14, "here now"],
  [15, "here 15 s ago"],
  [59, "here 45 s ago"],
  [60, "here 1 min ago"],
  [299, "here 4 min ago"],
])("describes a silence of %p seconds as %s", (seconds, text) => {
  expect(describeSilence(seconds * 1000)).toBe(text)
})
