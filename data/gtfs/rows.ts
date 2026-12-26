import type { RouteSummary, Stop } from "./types"

type ColumnTypes = { readonly [column: string]: "string" | "number" }

type Row<Columns extends ColumnTypes> = {
  [Column in keyof Columns]: Columns[Column] extends "string" ? string : number
}

/**
 * Builds a check that a row has these columns. expo-sqlite types its rows from
 * whatever the caller claims, so this is what stands in for a real type.
 */
export function hasColumns<const Columns extends ColumnTypes>(
  columns: Columns,
) {
  return (row: unknown): row is Row<Columns> =>
    typeof row === "object" &&
    row !== null &&
    Object.entries(columns).every(
      ([column, type]) => typeof Reflect.get(row, column) === type,
    )
}

const STOP = {
  stop_id: "string",
  stop_code: "string",
  stop_name: "string",
  lat: "number",
  lon: "number",
  last_service: "string",
} as const satisfies Record<keyof Stop, "string" | "number">

const ROUTE = {
  route_id: "string",
  short_name: "string",
  long_name: "string",
} as const satisfies Record<keyof RouteSummary, "string" | "number">

export const isStop = hasColumns(STOP)
export const isRoute = hasColumns(ROUTE)
export const isRouteForStop = hasColumns({ ...ROUTE, stop_id: "string" })
export const isRouteStop = hasColumns({
  ...STOP,
  direction_id: "string",
  seq: "number",
})
export const isRouteShape = hasColumns({
  direction_id: "string",
  shape_id: "string",
})
export const isDirectionHeadsign = hasColumns({
  direction_id: "string",
  headsign: "string",
})
export const isShape = hasColumns({ polyline: "string" })
export const isFeedEndDate = hasColumns({ feed_end_date: "string" })
