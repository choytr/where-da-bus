import { useState } from "react"
import { findAddress, type AddressResult } from "./findAddress"

type Attempt = {
  readonly query: string
  readonly result: AddressResult | "looking"
}

/** Looks an address up when asked to, and forgets it when the query changes. */
export function useAddressSearch(query: string) {
  const [latest, setLatest] = useState<Attempt | null>(null)

  const lookUp = async () => {
    if (query.trim() === "") return
    const attempt: Attempt = { query, result: "looking" }
    setLatest(attempt)
    const result = await findAddress(query)
    // By now there may be a newer attempt, or this one was dismissed.
    setLatest(current => (current === attempt ? { query, result } : current))
  }

  return {
    result: latest?.query === query ? latest.result : null,
    lookUp,
    dismiss: () => setLatest(null),
  }
}
