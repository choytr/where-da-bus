import { requireField, requireNumberField } from "./derive.mjs"
import { SCHEMA_VERSION } from "../../data/gtfs/schema.ts"

const SCHEMA_SQL = `
  PRAGMA journal_mode = DELETE;
  CREATE TABLE stops (
    stop_id   TEXT PRIMARY KEY,
    stop_code TEXT,
    stop_name TEXT NOT NULL,
    lat       REAL NOT NULL,
    lon       REAL NOT NULL,
    last_service TEXT NOT NULL
  );
  CREATE TABLE routes (
    route_id   TEXT PRIMARY KEY,
    short_name TEXT NOT NULL,
    long_name  TEXT NOT NULL
  );
  CREATE TABLE stop_routes (
    stop_id  TEXT NOT NULL,
    route_id TEXT NOT NULL,
    PRIMARY KEY (stop_id, route_id)
  );
  CREATE TABLE route_stops (
    route_id     TEXT NOT NULL,
    direction_id TEXT NOT NULL,
    valid_from   TEXT NOT NULL,
    seq          INTEGER NOT NULL,
    stop_id      TEXT NOT NULL,
    PRIMARY KEY (route_id, direction_id, valid_from, seq)
  ) WITHOUT ROWID;
  CREATE TABLE shapes (
    shape_id TEXT PRIMARY KEY,
    polyline TEXT NOT NULL
  );
  CREATE TABLE route_shapes (
    route_id     TEXT NOT NULL,
    direction_id TEXT NOT NULL,
    valid_from   TEXT NOT NULL,
    shape_id     TEXT NOT NULL,
    PRIMARY KEY (route_id, direction_id, valid_from)
  );
  CREATE TABLE route_directions (
    route_id     TEXT NOT NULL,
    direction_id TEXT NOT NULL,
    headsign     TEXT NOT NULL,
    PRIMARY KEY (route_id, direction_id, headsign)
  );
  CREATE TABLE meta (
    feed_start_date TEXT,
    feed_end_date   TEXT,
    generated_at    TEXT NOT NULL,
    schema_version  INTEGER NOT NULL
  );
  CREATE INDEX idx_stops_lat_lon ON stops(lat, lon);
  CREATE VIRTUAL TABLE stops_fts USING fts5(stop_name, content='stops', content_rowid='rowid');
`

/**
 * Some stops are in the feed twice, a few meters apart. The second one has the
 * same code, and an id that ends like this.
 */
const MERGE_SUFFIX = "_merge"

const stopCodeOf = stop => stop.stop_code ?? ""
const stopIdOf = stop => stop.stop_id ?? ""

function stopCodes(stops) {
  const codes = new Set()
  for (const stop of stops) {
    const code = stopCodeOf(stop)
    if (code !== "") codes.add(code)
  }
  return codes
}

/** Fails if a code that a rider could type would no longer find a stop. */
export function assertEveryStopCodeSurvives(before, after) {
  const survivors = stopCodes(after)
  const lost = [...stopCodes(before)].filter(code => !survivors.has(code))
  if (lost.length > 0) {
    throw new Error(
      `Duplicate-stop filter would leave no stop for stop_code ${lost.join(", ")}. ` +
        "A rider typing that number would get nothing back. Refusing to build.",
    )
  }
}

/**
 * Drops the second copy of a stop. `remap` has the id of the first copy for each,
 * because some trips only mention the second.
 */
export function withoutMergedDuplicateStops(stops) {
  const plainRows = stops.filter(stop => !stopIdOf(stop).endsWith(MERGE_SUFFIX))
  const codesOnPlainRows = stopCodes(plainRows)

  const kept = []
  const dropped = []
  const remap = new Map()
  for (const stop of stops) {
    const code = stopCodeOf(stop)
    const duplicates =
      stopIdOf(stop).endsWith(MERGE_SUFFIX) &&
      code !== "" &&
      codesOnPlainRows.has(code)
    if (!duplicates) {
      kept.push(stop)
      continue
    }
    dropped.push(stop)
    remap.set(stopIdOf(stop), survivingIdForCode(plainRows, code))
  }

  assertEveryStopCodeSurvives(stops, kept)
  return { kept, dropped, remap }
}

/** Has to pick the same stop as SEARCH_BY_CODE in data/gtfs/sql.ts. */
function survivingIdForCode(plainRows, code) {
  const ids = plainRows.filter(stop => stopCodeOf(stop) === code).map(stopIdOf)
  ids.sort((a, b) => a.length - b.length || (a < b ? -1 : a > b ? 1 : 0))
  return ids[0]
}

/**
 * Creates the tables in an empty database and fills them. Returns how many rows
 * were written, and how many were left out because they name an unknown id.
 */
export function emitDatabase(
  db,
  {
    stops,
    routes,
    stopRoutes,
    routeStops,
    shapes = [],
    routeShapes = [],
    routeDirections = [],
    lastService = new Map(),
    newestStart = "",
    feedStartDate,
    feedEndDate,
  },
) {
  db.exec(SCHEMA_SQL)

  const { dropped: droppedStops, remap } = withoutMergedDuplicateStops(stops)

  const survivingStop = stopId => remap.get(stopId) ?? stopId

  // A copy that was dropped can have the later service.
  const lastDayAt = new Map()
  for (const [id, day] of lastService) {
    const stopId = survivingStop(id)
    if (day > (lastDayAt.get(stopId) ?? "")) lastDayAt.set(stopId, day)
  }
  const isEnding = day => day !== undefined && day < newestStart

  const insertStop = db.prepare(
    "INSERT INTO stops (stop_id, stop_code, stop_name, lat, lon, last_service) VALUES (?, ?, ?, ?, ?, ?)",
  )
  const insertRoute = db.prepare(
    "INSERT INTO routes (route_id, short_name, long_name) VALUES (?, ?, ?)",
  )
  const insertStopRoute = db.prepare(
    "INSERT INTO stop_routes (stop_id, route_id) VALUES (?, ?)",
  )
  const insertRouteStop = db.prepare(
    "INSERT INTO route_stops (route_id, direction_id, valid_from, seq, stop_id) VALUES (?, ?, ?, ?, ?)",
  )
  const insertShape = db.prepare(
    "INSERT INTO shapes (shape_id, polyline) VALUES (?, ?)",
  )
  const insertRouteShape = db.prepare(
    "INSERT INTO route_shapes (route_id, direction_id, valid_from, shape_id) VALUES (?, ?, ?, ?)",
  )
  const insertRouteDirection = db.prepare(
    "INSERT INTO route_directions (route_id, direction_id, headsign) VALUES (?, ?, ?)",
  )
  const insertMeta = db.prepare(
    "INSERT INTO meta (feed_start_date, feed_end_date, generated_at, schema_version) VALUES (?, ?, ?, ?)",
  )

  db.exec("BEGIN")

  let stopsEnding = 0
  const knownStops = new Set()
  const isDropped = new Set(droppedStops)
  // Goes through all the rows, so that an error names the right line.
  stops.forEach((s, index) => {
    if (isDropped.has(s)) return
    const stopId = requireField(s, "stop_id", index, "stops.txt")
    const stopName = requireField(s, "stop_name", index, "stops.txt")
    const lat = requireNumberField(s, "stop_lat", index, "stops.txt")
    const lon = requireNumberField(s, "stop_lon", index, "stops.txt")
    const lastDay = lastDayAt.get(stopId)
    const ending = isEnding(lastDay)
    if (ending) stopsEnding += 1
    insertStop.run(
      stopId,
      s.stop_code ?? "",
      stopName,
      lat,
      lon,
      ending ? lastDay : "",
    )
    knownStops.add(stopId)
  })

  const knownRoutes = new Set()
  routes.forEach((r, index) => {
    const routeId = requireField(r, "route_id", index, "routes.txt")
    insertRoute.run(routeId, r.route_short_name ?? "", r.route_long_name ?? "")
    knownRoutes.add(routeId)
  })

  let stopRoutesInserted = 0
  let stopRoutesOrphaned = 0
  let stopRoutesDeduplicated = 0
  // Both copies of a stop can have the same route.
  const insertedPairs = new Set()
  for (const pair of stopRoutes) {
    const stopId = survivingStop(pair.stop_id)
    if (!knownStops.has(stopId) || !knownRoutes.has(pair.route_id)) {
      stopRoutesOrphaned += 1
      continue
    }
    const key = `${stopId}\0${pair.route_id}`
    if (insertedPairs.has(key)) {
      stopRoutesDeduplicated += 1
      continue
    }
    insertedPairs.add(key)
    insertStopRoute.run(stopId, pair.route_id)
    stopRoutesInserted += 1
  }

  let routeStopsInserted = 0
  let routeStopsOrphaned = 0
  for (const rs of routeStops) {
    const stopId = survivingStop(rs.stop_id)
    if (!knownStops.has(stopId) || !knownRoutes.has(rs.route_id)) {
      routeStopsOrphaned += 1
      continue
    }
    insertRouteStop.run(
      rs.route_id,
      rs.direction_id,
      rs.valid_from ?? "",
      rs.seq,
      stopId,
    )
    routeStopsInserted += 1
  }

  const knownShapes = new Set()
  for (const shape of shapes) {
    insertShape.run(shape.shape_id, shape.polyline)
    knownShapes.add(shape.shape_id)
  }

  let routeShapesInserted = 0
  let routeShapesOrphaned = 0
  for (const rs of routeShapes) {
    if (!knownRoutes.has(rs.route_id) || !knownShapes.has(rs.shape_id)) {
      routeShapesOrphaned += 1
      continue
    }
    insertRouteShape.run(
      rs.route_id,
      rs.direction_id,
      rs.valid_from ?? "",
      rs.shape_id,
    )
    routeShapesInserted += 1
  }

  let routeDirectionsInserted = 0
  let routeDirectionsOrphaned = 0
  for (const rd of routeDirections) {
    if (!knownRoutes.has(rd.route_id)) {
      routeDirectionsOrphaned += 1
      continue
    }
    insertRouteDirection.run(rd.route_id, rd.direction_id, rd.headsign)
    routeDirectionsInserted += 1
  }

  insertMeta.run(
    feedStartDate ?? null,
    feedEndDate ?? null,
    new Date().toISOString(),
    SCHEMA_VERSION,
  )

  db.exec("INSERT INTO stops_fts(stops_fts) VALUES('rebuild')")
  db.exec("COMMIT")
  db.exec("VACUUM")

  return {
    stops: knownStops.size,
    routes: knownRoutes.size,
    stopRoutes: stopRoutesInserted,
    routeStops: routeStopsInserted,
    shapes: knownShapes.size,
    routeShapes: routeShapesInserted,
    routeDirections: routeDirectionsInserted,
    stopsEnding,
    duplicateStopsDropped: droppedStops.length,
    stopRoutesOrphaned,
    routeStopsOrphaned,
    routeShapesOrphaned,
    routeDirectionsOrphaned,
    stopRoutesDeduplicated,
  }
}
