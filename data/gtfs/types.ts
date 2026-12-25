// Field names match the GTFS feed's.

export type Stop = {
  stop_id: string
  /** The number printed on the sign. Empty for a few stops. */
  stop_code: string
  stop_name: string
  lat: number
  lon: number
}

export type StopWithDistance = Stop & { meters: number }

export type RouteSummary = {
  route_id: string
  /** The number on the bus. Empty for the train, which only has a long name. */
  short_name: string
  long_name: string
}

export type RouteDirection = {
  directionId: string
  shapeId: string | null
  /** Every sign this direction runs under. Live buses only report their sign. */
  headsigns: string[]
  /** In the order they are served. A loop can list a stop twice. */
  stops: Stop[]
}
