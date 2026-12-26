import { useEffect, useState } from "react"
import { schedule } from "./schedule"

/** The value, once it has stopped changing for `ms`. */
export function useDebounced<T>(value: T, ms: number): T {
  const [settled, setSettled] = useState(value)
  useEffect(() => schedule(() => setSettled(() => value), ms), [value, ms])
  return settled
}
