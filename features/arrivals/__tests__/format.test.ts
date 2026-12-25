import {
  ageLabel,
  countdown,
  isOutOfDate,
  type BoardClock,
} from "@/features/arrivals/format"
import { SERVER_TIME, anArrival, minutesLater } from "@/testing/thebus"

const fresh: BoardClock = { now: SERVER_TIME, sentAt: SERVER_TIME }
const due = (minutes: number) => anArrival({ arrivesAt: minutesLater(minutes) })

describe("countdown", () => {
  it.each([
    [0, "Arriving"],
    [0.4, "Arriving"],
    [1, "1 min"],
    [4.9, "4 min"],
    [59, "59 min"],
    [60, "1h 00m"],
    [142, "2h 22m"],
  ])("writes %s minutes as %s", (minutes, text) => {
    expect(countdown(due(minutes), fresh)).toBe(text)
  })

  it("trusts a fresh board that still lists a late bus", () => {
    expect(countdown(due(-3), fresh)).toBe("Arriving")
  })
})

describe("on a board that stopped updating", () => {
  const tenMinutesOld = { now: minutesLater(10), sentAt: SERVER_TIME }

  it("doesn't keep saying that a bus from back then is arriving", () => {
    expect(countdown(due(5), tenMinutesOld)).toBe("Was due")
    expect(isOutOfDate(due(5), tenMinutesOld)).toBe(true)
  })

  it("still counts down to buses that aren't due yet", () => {
    expect(countdown(due(15), tenMinutesOld)).toBe("5 min")
    expect(isOutOfDate(due(15), tenMinutesOld)).toBe(false)
  })

  it("allows for the time between two updates", () => {
    const almostAMinute = { now: minutesLater(5.9), sentAt: SERVER_TIME }
    expect(countdown(due(5), almostAMinute)).toBe("Arriving")
  })
})

describe("ageLabel", () => {
  const now = new Date("2026-08-02T08:00:00Z")
  it.each([
    [-5, "just now"],
    [4, "just now"],
    [12, "12s ago"],
    [59, "59s ago"],
    [60, "1 min ago"],
    [185, "3 min ago"],
  ])("writes %s seconds as %s", (seconds, text) => {
    const receivedAt = new Date(now.getTime() - seconds * 1000)
    expect(ageLabel(receivedAt, now)).toBe(text)
  })
})
