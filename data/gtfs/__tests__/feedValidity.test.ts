import {
  feedValidity,
  formatFeedDate,
  parseFeedDate,
  timeAgo,
} from "@/data/gtfs/feedValidity"

const FEED_END = "20260822"

describe("feedValidity", () => {
  it("calls the feed current on the last day it is valid through", () => {
    // It is still valid on its last day.
    const validity = feedValidity(FEED_END, new Date(2026, 7, 22, 12, 0, 0))
    expect(validity).toEqual({
      state: "current",
      endsOn: parseFeedDate(FEED_END),
    })
  })

  it("is still current in the last second of the last day", () => {
    const validity = feedValidity(
      FEED_END,
      new Date(2026, 7, 22, 23, 59, 59, 0),
    )
    expect(validity.state).toBe("current")
  })

  it("is expired in the first second of the next day", () => {
    const validity = feedValidity(FEED_END, new Date(2026, 7, 23, 0, 0, 0, 0))
    expect(validity.state).toBe("expired")
  })

  it("is expired long after the end date", () => {
    const validity = feedValidity(FEED_END, new Date(2027, 0, 1, 9, 0, 0))
    expect(validity.state).toBe("expired")
  })

  it("is current long before the end date", () => {
    const validity = feedValidity(FEED_END, new Date(2026, 6, 30, 9, 0, 0))
    expect(validity.state).toBe("current")
  })

  it("carries the end date so the screen can name it", () => {
    const validity = feedValidity(FEED_END, new Date(2027, 0, 1))
    expect(
      validity.state === "expired" && formatFeedDate(validity.endsOn),
    ).toBe("22 August 2026")
  })

  it("says unknown rather than current when the feed stated no end date", () => {
    expect(feedValidity(null, new Date(2027, 0, 1))).toEqual({
      state: "unknown",
    })
  })

  it("says unknown for an end date that is not eight digits", () => {
    expect(feedValidity("2026-08-22", new Date(2026, 0, 1))).toEqual({
      state: "unknown",
    })
    expect(feedValidity("", new Date(2026, 0, 1))).toEqual({ state: "unknown" })
  })
})

describe("parseFeedDate", () => {
  it("parses YYYYMMDD as the final instant of that day", () => {
    const parsed = parseFeedDate("20260822")
    expect(parsed).toEqual(new Date(2026, 7, 22, 23, 59, 59, 999))
  })

  it("tolerates surrounding whitespace from the feed", () => {
    expect(parseFeedDate(" 20260822 ")).toEqual(parseFeedDate("20260822"))
  })

  it("rejects a date that does not exist rather than rolling it forward", () => {
    // `Date` would make this March 3.
    expect(parseFeedDate("20260231")).toBeNull()
    expect(parseFeedDate("20261301")).toBeNull()
  })

  it("rejects non-numeric and wrong-length input", () => {
    expect(parseFeedDate("202608")).toBeNull()
    expect(parseFeedDate("2026082x")).toBeNull()
    expect(parseFeedDate("")).toBeNull()
  })
})

describe("formatFeedDate", () => {
  it("spells the month out so the date cannot be read day-first or month-first", () => {
    expect(formatFeedDate(new Date(2026, 7, 22))).toBe("22 August 2026")
    expect(formatFeedDate(new Date(2026, 0, 1))).toBe("1 January 2026")
    expect(formatFeedDate(new Date(2026, 11, 31))).toBe("31 December 2026")
  })
})

describe("timeAgo", () => {
  const now = new Date("2026-08-11T12:00:00.000Z")
  const ago = (ms: number) => timeAgo(new Date(now.getTime() - ms), now)

  const SECOND = 1000
  const MINUTE = 60 * SECOND
  const HOUR = 60 * MINUTE
  const DAY = 24 * HOUR

  it("reads in the units that matter for a weekly refresh", () => {
    expect(ago(0)).toBe("just now")
    expect(ago(59 * SECOND)).toBe("just now")
    expect(ago(MINUTE)).toBe("1 minute ago")
    expect(ago(45 * MINUTE)).toBe("45 minutes ago")
    expect(ago(HOUR)).toBe("1 hour ago")
    expect(ago(5 * HOUR)).toBe("5 hours ago")
    expect(ago(DAY)).toBe("1 day ago")
    expect(ago(9 * DAY)).toBe("9 days ago")
  })

  it("rounds down at every boundary", () => {
    expect(ago(119 * SECOND)).toBe("1 minute ago")
    expect(ago(2 * HOUR - SECOND)).toBe("1 hour ago")
    expect(ago(2 * DAY - SECOND)).toBe("1 day ago")
  })

  /** The phone's clock can be set back. */
  it("never reads as the future when the clock has moved backwards", () => {
    expect(ago(-HOUR)).toBe("just now")
  })
})
