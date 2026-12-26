// TheBus sends Hawaii wall-clock times without a time zone. Hawaii is UTC-10
// all year, whatever zone the phone is set to.
const BEHIND_UTC_MS = 10 * 60 * 60 * 1000

const DATE = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/
const TIME = /^(\d{1,2}):(\d{2})(?::(\d{2}))?\s*(AM|PM)$/i

/** Reads a date like "8/2/2026" and a time like "1:05 PM". */
export function hawaiiDateTime(date: string, time: string): Date | null {
  const dateParts = DATE.exec(date)
  const timeParts = TIME.exec(time)
  if (dateParts === null || timeParts === null) return null

  const month = Number(dateParts[1])
  const day = Number(dateParts[2])
  const midnight = new Date(Date.UTC(Number(dateParts[3]), month - 1, day))
  // Date.UTC turns February 30 into March 2 instead of refusing it.
  if (midnight.getUTCMonth() !== month - 1 || midnight.getUTCDate() !== day) {
    return null
  }

  const hour = Number(timeParts[1])
  const minute = Number(timeParts[2])
  const second = Number(timeParts[3] ?? 0)
  if (hour < 1 || hour > 12 || minute > 59 || second > 59) return null

  const hour24 = (hour % 12) + (/pm/i.test(time) ? 12 : 0)
  const sinceMidnightMs = ((hour24 * 60 + minute) * 60 + second) * 1000
  return new Date(midnight.getTime() + sinceMidnightMs + BEHIND_UTC_MS)
}

/** Reads a timestamp like "8/2/2026 1:05:30 PM". */
export function hawaiiTimestamp(timestamp: string): Date | null {
  const space = timestamp.indexOf(" ")
  if (space === -1) return null
  return hawaiiDateTime(timestamp.slice(0, space), timestamp.slice(space + 1))
}

/** The day in Hawaii, like "20260802". */
export function hawaiiDay(instant: Date): string {
  const local = new Date(instant.getTime() - BEHIND_UTC_MS)
  return local.toISOString().slice(0, 10).replaceAll("-", "")
}

/** The time in Hawaii, like "1:05 PM". */
export function hawaiiClock(instant: Date): string {
  const local = new Date(instant.getTime() - BEHIND_UTC_MS)
  const hours = local.getUTCHours()
  const minutes = String(local.getUTCMinutes()).padStart(2, "0")
  return `${hours % 12 || 12}:${minutes} ${hours < 12 ? "AM" : "PM"}`
}
