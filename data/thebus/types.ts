import type { Coords } from "@/lib/distance"

// TheBus's replies, already checked and converted. How the raw ones look is in
// docs/api/README.md.

export type ApiFailure =
  /** The API key was refused. Only a new key fixes this. */
  | { readonly kind: "unauthorized" }
  /** TheBus answered with an error message of its own. */
  | { readonly kind: "api"; readonly message: string }
  | { readonly kind: "unreachable" }
  | { readonly kind: "malformed" }

export type Result<T> =
  | { readonly ok: true; readonly data: T }
  | { readonly ok: false; readonly failure: ApiFailure }

/** When a reply was sent, by each clock. The phone's can be wrong. */
export type Timestamps = {
  readonly serverTime: Date
  readonly receivedAt: Date
}

export type Arrival = {
  readonly id: string
  /** Not the same as the trip ids in the bundled GTFS data. */
  readonly tripId: string
  /** The number on the bus, not a GTFS route id. */
  readonly route: string
  readonly headsign: string
  readonly direction: string
  readonly arrivesAt: Date
  /** "live" means the time comes from the bus's GPS. */
  readonly estimate: "live" | "scheduled"
  /** Null until a bus has been assigned to the trip. */
  readonly vehicle: string | null
  /** A GTFS shape id: the exact line this trip follows. */
  readonly shape: string | null
  readonly position: Coords | null
  readonly canceled: boolean
}

export type ArrivalBoard = Timestamps & {
  readonly stopCode: string
  /** Soonest first. */
  readonly arrivals: readonly Arrival[]
}

export type Vehicle = {
  /** The number painted on the bus. */
  readonly number: string
  readonly tripId: string | null
  /** The number on the bus, not a GTFS route id. */
  readonly route: string | null
  readonly position: Coords
  readonly headsign: string | null
  /** Minutes ahead of schedule. Negative means late. */
  readonly adherence: number | null
  /** Can be years ago: buses that stopped reporting stay in the feed. */
  readonly lastMessage: Date
}

export type Fleet = Timestamps & { readonly vehicles: readonly Vehicle[] }
