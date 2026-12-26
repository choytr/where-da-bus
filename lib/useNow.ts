import { useEffect, useState } from "react"
import { AppState } from "react-native"
import { repeat } from "./schedule"

/** The phone's time, updated every `intervalMs` and when the app reopens. */
export function useNow(intervalMs: number): Date {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const update = () => setNow(new Date())
    const stop = repeat(update, intervalMs)
    // Timers don't run in the background.
    const subscription = AppState.addEventListener("change", status => {
      if (status === "active") update()
    })
    return () => {
      stop()
      subscription.remove()
    }
  }, [intervalMs])
  return now
}
