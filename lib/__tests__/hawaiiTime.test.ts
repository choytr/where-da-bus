import {
  hawaiiClock,
  hawaiiDay,
  hawaiiDateTime,
  hawaiiTimestamp,
} from "@/lib/hawaiiTime"

describe("hawaiiDateTime", () => {
  it("reads a scheduled stop time as Hawaii local, not device local", () => {
    expect(hawaiiDateTime("8/1/2026", "10:45 PM")?.toISOString()).toBe(
      "2026-08-02T08:45:00.000Z",
    )
  })

  it("puts 12:21 AM just after midnight rather than just after noon", () => {
    expect(hawaiiDateTime("8/2/2026", "12:21 AM")?.toISOString()).toBe(
      "2026-08-02T10:21:00.000Z",
    )
  })

  it("puts 12:05 PM just after noon", () => {
    expect(hawaiiDateTime("8/2/2026", "12:05 PM")?.toISOString()).toBe(
      "2026-08-02T22:05:00.000Z",
    )
  })

  it("keeps the date it was given rather than assuming today", () => {
    expect(hawaiiDateTime("8/1/2026", "11:42 PM")?.toISOString()).toBe(
      "2026-08-02T09:42:00.000Z",
    )
  })

  it("accepts single-digit and double-digit month, day and hour", () => {
    expect(hawaiiDateTime("12/9/2026", "5:13 AM")?.toISOString()).toBe(
      "2026-12-09T15:13:00.000Z",
    )
    expect(hawaiiDateTime("12/09/2026", "05:13 AM")?.toISOString()).toBe(
      "2026-12-09T15:13:00.000Z",
    )
  })

  it("reads the whole time rather than a time embedded in it", () => {
    expect(hawaiiDateTime("8/1/2026", "10:08:53 PM")?.toISOString()).toBe(
      "2026-08-02T08:08:53.000Z",
    )
  })

  it("rejects a time with anything around it", () => {
    expect(hawaiiDateTime("8/1/2026", "at 10:45 PM")).toBeNull()
    expect(hawaiiDateTime("8/1/2026", "10:45 PM today")).toBeNull()
    expect(hawaiiDateTime("8/1/2026 10:45 PM", "10:45 PM")).toBeNull()
  })

  it("returns null rather than an Invalid Date for junk", () => {
    expect(hawaiiDateTime("", "")).toBeNull()
    expect(hawaiiDateTime("8/1/2026", "")).toBeNull()
    expect(hawaiiDateTime("not a date", "10:45 PM")).toBeNull()
    expect(hawaiiDateTime("8/1/2026", "25:00 PM")).toBeNull()
    expect(hawaiiDateTime("8/1/2026", "10:45")).toBeNull()
    expect(hawaiiDateTime("8/1/2026", "10:60 PM")).toBeNull()
  })

  it("reads am/pm case-insensitively", () => {
    expect(hawaiiDateTime("8/1/2026", "10:45 pm")?.toISOString()).toBe(
      "2026-08-02T08:45:00.000Z",
    )
  })

  it("resolves an evening arrival on the last day of a month", () => {
    expect(hawaiiDateTime("8/31/2026", "2:00 PM")?.toISOString()).toBe(
      "2026-09-01T00:00:00.000Z",
    )
    expect(hawaiiDateTime("8/31/2026", "10:00 PM")?.toISOString()).toBe(
      "2026-09-01T08:00:00.000Z",
    )
    expect(hawaiiDateTime("1/31/2026", "11:59 PM")?.toISOString()).toBe(
      "2026-02-01T09:59:00.000Z",
    )
    expect(hawaiiDateTime("2/28/2026", "10:00 PM")?.toISOString()).toBe(
      "2026-03-01T08:00:00.000Z",
    )
  })

  it("resolves an evening arrival on the last day of a year", () => {
    expect(hawaiiDateTime("12/31/2026", "10:00 PM")?.toISOString()).toBe(
      "2027-01-01T08:00:00.000Z",
    )
  })

  it("resolves the evening of a leap day", () => {
    expect(hawaiiDateTime("2/29/2028", "10:00 PM")?.toISOString()).toBe(
      "2028-03-01T08:00:00.000Z",
    )
  })

  it("still rejects a date the calendar does not have", () => {
    expect(hawaiiDateTime("2/30/2026", "10:00 AM")).toBeNull()
    expect(hawaiiDateTime("2/31/2026", "10:00 AM")).toBeNull()
    expect(hawaiiDateTime("2/29/2026", "10:00 AM")).toBeNull()
    expect(hawaiiDateTime("4/31/2026", "10:00 AM")).toBeNull()
    expect(hawaiiDateTime("13/1/2026", "10:00 AM")).toBeNull()
    expect(hawaiiDateTime("1/32/2026", "10:00 AM")).toBeNull()
    expect(hawaiiDateTime("0/15/2026", "10:00 AM")).toBeNull()
    expect(hawaiiDateTime("1/0/2026", "10:00 AM")).toBeNull()
  })
})

describe("hawaiiTimestamp", () => {
  it("reads the server timestamp, which carries seconds", () => {
    expect(hawaiiTimestamp("8/1/2026 10:35:40 PM")?.toISOString()).toBe(
      "2026-08-02T08:35:40.000Z",
    )
  })

  it("accepts a timestamp without seconds", () => {
    expect(hawaiiTimestamp("8/1/2026 10:35 PM")?.toISOString()).toBe(
      "2026-08-02T08:35:00.000Z",
    )
  })

  it("returns null for junk", () => {
    expect(hawaiiTimestamp("")).toBeNull()
    expect(hawaiiTimestamp("8/1/2026")).toBeNull()
    expect(hawaiiTimestamp("nonsense")).toBeNull()
  })

  it("reads a server timestamp from the evening of a month end", () => {
    expect(hawaiiTimestamp("8/31/2026 10:35:40 PM")?.toISOString()).toBe(
      "2026-09-01T08:35:40.000Z",
    )
    expect(hawaiiTimestamp("12/31/2026 11:59:59 PM")?.toISOString()).toBe(
      "2027-01-01T09:59:59.000Z",
    )
  })
})

it("changes the day at midnight in Honolulu", () => {
  expect(hawaiiDay(new Date("2026-12-06T09:59:59.000Z"))).toBe("20261205")
  expect(hawaiiDay(new Date("2026-12-06T10:00:00.000Z"))).toBe("20261206")
})

describe("hawaiiClock", () => {
  it("renders an instant as the wall clock in Honolulu, not on the device", () => {
    expect(hawaiiClock(new Date("2026-08-02T08:45:00.000Z"))).toBe("10:45 PM")
  })

  it("writes midnight as 12 AM and noon as 12 PM", () => {
    expect(hawaiiClock(new Date("2026-08-02T10:00:00.000Z"))).toBe("12:00 AM")
    expect(hawaiiClock(new Date("2026-08-02T22:00:00.000Z"))).toBe("12:00 PM")
  })

  it("pads minutes but not the hour", () => {
    expect(hawaiiClock(new Date("2026-08-02T15:05:00.000Z"))).toBe("5:05 AM")
  })
})
