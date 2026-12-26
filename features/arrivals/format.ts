import type { Arrival } from "@/data/thebus"

/** TheBus's time, now and when it sent the board that is on screen. */
export type BoardClock = { readonly now: Date; readonly sentAt: Date }

/**
 * The arrival was still coming when the board was sent, but its time has passed
 * and there is no newer board. The bus may or may not have been here.
 */
export function isOutOfDate(arrival: Arrival, clock: BoardClock): boolean {
  const arrivesAt = arrival.arrivesAt.getTime()
  return (
    arrivesAt > clock.sentAt.getTime() &&
    clock.now.getTime() - arrivesAt >= 60_000
  )
}

export function countdown(arrival: Arrival, clock: BoardClock): string {
  if (isOutOfDate(arrival, clock)) return "Was due"
  const untilMs = arrival.arrivesAt.getTime() - clock.now.getTime()
  const minutes = Math.floor(untilMs / 60_000)
  if (minutes < 1) return "Arriving"
  if (minutes < 60) return `${minutes} min`
  const rest = String(minutes % 60).padStart(2, "0")
  return `${Math.floor(minutes / 60)}h ${rest}m`
}

/** How long ago something was received, by the phone's clock. */
export function ageLabel(receivedAt: Date, now: Date): string {
  const ageMs = now.getTime() - receivedAt.getTime()
  const seconds = Math.max(0, Math.floor(ageMs / 1000))
  if (seconds < 5) return "just now"
  if (seconds < 60) return `${seconds}s ago`
  return `${Math.floor(seconds / 60)} min ago`
}
