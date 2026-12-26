export type Adherence = "late" | "early" | "onTime" | "unknown"

const LATE_MINUTES = 5
const EARLY_MINUTES = 2

/** Takes minutes ahead of schedule, which TheBus sends negative for late. */
export function adherenceOf(minutes: number | null): Adherence {
  if (minutes === null) return "unknown"
  if (minutes <= -LATE_MINUTES) return "late"
  if (minutes >= EARLY_MINUTES) return "early"
  return "onTime"
}
