// Node also runs this file (the build and publish scripts), so it can only
// import types.

/**
 * The version of the database tables this app can read. It is part of every
 * published filename, so an app never downloads a database it cannot open.
 * Bump it, and rebuild `assets/db/gtfs.db`, whenever the tables change.
 */
export const SCHEMA_VERSION = 3

export const SCHEMA_VERSION_SQL = `
  SELECT schema_version FROM meta LIMIT 1
`

export const COUNTED = [
  "stops",
  "routes",
  "stopRoutes",
  "routeStops",
  "shapes",
  "routeShapes",
  "routeDirections",
  "searchable",
] as const

export type TableCounts = Record<(typeof COUNTED)[number], number>

/**
 * The fewest rows a complete database can have. A checksum only proves that a
 * download arrived intact; this catches one that was built from a broken feed.
 */
export const FLOOR: TableCounts = {
  stops: 3000,
  routes: 100,
  stopRoutes: 5000,
  routeStops: 5000,
  shapes: 400,
  routeShapes: 150,
  routeDirections: 200,
  searchable: 1000,
}

/** `searchable` runs a real search, because an empty index has no other symptom. */
export const FLOOR_COUNTS = `
  SELECT
    (SELECT count(*) FROM stops)            AS stops,
    (SELECT count(*) FROM routes)           AS routes,
    (SELECT count(*) FROM stop_routes)      AS stopRoutes,
    (SELECT count(*) FROM route_stops)      AS routeStops,
    (SELECT count(*) FROM shapes)           AS shapes,
    (SELECT count(*) FROM route_shapes)     AS routeShapes,
    (SELECT count(*) FROM route_directions) AS routeDirections,
    (SELECT count(*) FROM stops_fts WHERE stops_fts MATCH '"st"*') AS searchable
`

export function meetsFloor(counts: TableCounts): boolean {
  return COUNTED.every(name => counts[name] > FLOOR[name])
}
