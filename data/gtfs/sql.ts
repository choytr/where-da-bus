// The tests also run these queries in Node, so this file can only import types.

const STOP_COLUMNS = "stop_id, stop_code, stop_name, lat, lon, last_service"
const ROUTE_COLUMNS = "route_id, short_name, long_name"

const placeholders = (count: number): string =>
  new Array(count).fill("?").join(", ")

/** Numbered routes first, in number order, then the lettered ones. */
const byRouteNumber = (column: string): string => `
    CASE WHEN CAST(${column} AS INTEGER) > 0 THEN 0 ELSE 1 END,
    CAST(${column} AS INTEGER),
    ${column}`

/** Binds (match, limit). Build the match with `toFtsQuery`. */
export const SEARCH_BY_NAME = `
  SELECT s.stop_id, s.stop_code, s.stop_name, s.lat, s.lon, s.last_service
  FROM stops_fts f
  JOIN stops s ON s.rowid = f.rowid
  WHERE stops_fts MATCH ?
  ORDER BY rank
  LIMIT ?
`

/**
 * The feed drops most okinas ("KANEOHE") but keeps a few ("HO'OPILI"), which
 * the index takes for two words. `matchesWords` finds these.
 */
export const STOPS_WITH_APOSTROPHE = `
  SELECT ${STOP_COLUMNS} FROM stops WHERE stop_name LIKE '%''%'
`

/** Ordered so that a duplicated code always finds the same stop. */
export const SEARCH_BY_CODE = `
  SELECT ${STOP_COLUMNS} FROM stops WHERE stop_code = ?
  ORDER BY LENGTH(stop_id), stop_id
  LIMIT 1
`

export const stopsByIdsSql = (count: number): string =>
  `SELECT ${STOP_COLUMNS} FROM stops WHERE stop_id IN (${placeholders(count)})`

/** By the same code as `stopCode` in names.ts. */
export const stopsByCodesSql = (count: number): string => `
  SELECT ${STOP_COLUMNS} FROM stops
  WHERE COALESCE(NULLIF(stop_code, ''), stop_id) IN (${placeholders(count)})
`

/** Binds (minLat, maxLat, minLon, maxLon), from `boundingBox`. */
export const NEARBY_IN_BOX = `
  SELECT ${STOP_COLUMNS} FROM stops
  WHERE lat BETWEEN ? AND ? AND lon BETWEEN ? AND ?
`

/** The feed's last valid day, as YYYYMMDD. */
export const FEED_END_DATE = `
  SELECT feed_end_date FROM meta LIMIT 1
`

/** One query for a whole list of stops, with `stop_id` on each row to group by. */
export const routesForStopsSql = (count: number): string => `
  SELECT sr.stop_id, r.route_id, r.short_name, r.long_name
  FROM stop_routes sr
  JOIN routes r ON r.route_id = sr.route_id
  WHERE sr.stop_id IN (${placeholders(count)})
  ORDER BY ${byRouteNumber("r.short_name")}
`

export const ROUTE_BY_ID = `
  SELECT ${ROUTE_COLUMNS} FROM routes WHERE route_id = ?
`

/**
 * The live API names routes by `short_name`, and `route_id` is not the number
 * on the bus: `route_id` 40 is Route C. The two feeds also differ in case.
 */
export const ROUTE_BY_SHORT_NAME = `
  SELECT ${ROUTE_COLUMNS} FROM routes
  WHERE short_name = ? COLLATE NOCASE AND short_name <> ''
  LIMIT 1
`

/**
 * Binds (anywhere, anywhere, exact, prefix, limit), from `toLikeQuery`. Never
 * matches `route_id`, for the reason above.
 */
export const SEARCH_ROUTES = `
  SELECT ${ROUTE_COLUMNS}
  FROM routes
  WHERE short_name LIKE ? ESCAPE '\\'
    OR REPLACE(long_name, '''', '') LIKE ? ESCAPE '\\'
  ORDER BY
    CASE
      WHEN short_name = ? COLLATE NOCASE THEN 0
      WHEN short_name LIKE ? ESCAPE '\\' THEN 1
      ELSE 2
    END,
    ${byRouteNumber("short_name")}
  LIMIT ?
`

/** Keeps the rows of the schedule that runs on a day, for each direction. */
const inScheduleOn = (table: string): string => `
  valid_from = (
    SELECT MAX(other.valid_from) FROM ${table} other
    WHERE other.route_id = ${table}.route_id
      AND other.direction_id = ${table}.direction_id
      AND other.valid_from <= ?
  )`

/** Binds (route_id, day), with the day as YYYYMMDD. */
export const ROUTE_STOPS = `
  SELECT direction_id, seq, s.stop_id, s.stop_code, s.stop_name, s.lat, s.lon, s.last_service
  FROM route_stops
  JOIN stops s ON s.stop_id = route_stops.stop_id
  WHERE route_id = ? AND ${inScheduleOn("route_stops")}
  ORDER BY direction_id, seq
`

/** Binds (route_id, day), like `ROUTE_STOPS`. */
export const ROUTE_SHAPES = `
  SELECT direction_id, shape_id FROM route_shapes
  WHERE route_id = ? AND ${inScheduleOn("route_shapes")}
`

/** A direction can have several headsigns, so match against the whole set. */
export const DIRECTION_HEADSIGNS = `
  SELECT direction_id, headsign FROM route_directions WHERE route_id = ?
`

/**
 * Keyed by shape rather than route, because each live arrival names the exact
 * shape its bus is driving, which may be a short or express version.
 */
export const SHAPE_BY_ID = `
  SELECT polyline FROM shapes WHERE shape_id = ?
`
