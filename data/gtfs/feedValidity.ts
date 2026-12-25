/** Whether the stop data is past the last day its publisher vouched for. */
export type FeedValidity =
  | { state: "unknown" }
  | { state: "current"; endsOn: Date }
  | { state: "expired"; endsOn: Date }

const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
]

/**
 * Reads GTFS's YYYYMMDD as the end of that day, because the feed is still
 * valid on it. Null for a date that doesn't exist, which `Date` would roll over.
 */
export function parseFeedDate(value: string): Date | null {
  const match = /^(\d{4})(\d{2})(\d{2})$/.exec(value.trim())
  if (match === null) return null

  const [, year, month, day] = match
  const parsed = new Date(
    Number(year),
    Number(month) - 1,
    Number(day),
    23,
    59,
    59,
    999,
  )
  const rolledOver =
    parsed.getFullYear() !== Number(year) ||
    parsed.getMonth() !== Number(month) - 1 ||
    parsed.getDate() !== Number(day)

  return rolledOver ? null : parsed
}

export function feedValidity(
  feedEndDate: string | null,
  now: Date,
): FeedValidity {
  if (feedEndDate === null) return { state: "unknown" }
  const endsOn = parseFeedDate(feedEndDate)
  if (endsOn === null) return { state: "unknown" }
  return now.getTime() > endsOn.getTime()
    ? { state: "expired", endsOn }
    : { state: "current", endsOn }
}

/** Avoids `toLocaleDateString`, whose output varies between devices. */
export function formatFeedDate(date: Date): string {
  return `${date.getDate()} ${MONTHS[date.getMonth()]} ${date.getFullYear()}`
}

export function timeAgo(then: Date, now: Date): string {
  const seconds = Math.max(
    0,
    Math.floor((now.getTime() - then.getTime()) / 1000),
  )
  if (seconds < 60) return "just now"

  const minutes = Math.floor(seconds / 60)
  if (minutes < 60)
    return minutes === 1 ? "1 minute ago" : `${minutes} minutes ago`

  const hours = Math.floor(minutes / 60)
  if (hours < 24) return hours === 1 ? "1 hour ago" : `${hours} hours ago`

  const days = Math.floor(hours / 24)
  return days === 1 ? "1 day ago" : `${days} days ago`
}
