/**
 * Turns Oahu's GTFS feed into the database that the app comes with, and that
 * publish.mjs publishes. Run it with `npm run build:gtfs`.
 */

import { DatabaseSync } from "node:sqlite"
import { mkdir, readFile, rename, rm, writeFile } from "node:fs/promises"
import { existsSync } from "node:fs"
import { execFile } from "node:child_process"
import { promisify } from "node:util"
import path from "node:path"
import {
  parseCsv,
  deriveStopRoutes,
  deriveRouteStops,
  deriveRouteShapes,
  deriveRouteDirections,
  deriveShapes,
  deriveLastService,
  newestScheduleStart,
  representativeTrips,
} from "./derive.mjs"
import { emitDatabase } from "./emit.mjs"
import { CACHE_FOLDER, FEED_FILE, downloadFeed } from "./feed.mjs"
import { FLOOR_COUNTS, meetsFloor } from "../../data/gtfs/schema.ts"

/**
 * How far a route's line may be off the road. 5 meters would take a third more
 * space, and a road is wider than 10.
 */
const SHAPE_TOLERANCE_METERS = 10

const execFileAsync = promisify(execFile)

const ROOT = path.resolve(import.meta.dirname, "../..")
const OUT = path.join(ROOT, "assets/db/gtfs.db")

async function extract() {
  try {
    await execFileAsync("unzip", ["-qo", FEED_FILE, "-d", CACHE_FOLDER])
  } catch (error) {
    if (error.code === "ENOENT") {
      throw new Error(
        "Missing prerequisite: the `unzip` command was not found on PATH. " +
          "Install it (e.g. `apt install unzip` on WSL/Debian, `choco install unzip` " +
          "on Windows, preinstalled on macOS) and re-run `npm run build:gtfs`.",
        { cause: error },
      )
    }
    throw error
  }
  const read = name => readFile(path.join(CACHE_FOLDER, name), "utf8")
  return {
    stops: parseCsv(await read("stops.txt")),
    routes: parseCsv(await read("routes.txt")),
    trips: parseCsv(await read("trips.txt")),
    stopTimes: parseCsv(await read("stop_times.txt")),
    shapes: parseCsv(await read("shapes.txt")),
    calendar: parseCsv(await read("calendar.txt")),
    calendarDates: parseCsv(await read("calendar_dates.txt")),
    feedInfo: parseCsv(await read("feed_info.txt")),
  }
}

async function main() {
  if (existsSync(FEED_FILE)) {
    console.log("Using cached feed. Delete .gtfs-cache to refetch.")
  } else {
    await downloadFeed()
  }
  console.log(
    "Extracting and parsing (stop_times.txt is large, expect a pause)",
  )
  const feed = await extract()

  console.log(
    `stops=${feed.stops.length} routes=${feed.routes.length} trips=${feed.trips.length} stop_times=${feed.stopTimes.length}`,
  )

  const stopRoutes = deriveStopRoutes(feed.stopTimes, feed.trips)
  const routeStops = deriveRouteStops(feed.stopTimes, feed.trips)
  // From the same trips as the stops, so that the line goes past them.
  const routeShapes = deriveRouteShapes(
    feed.trips,
    representativeTrips(feed.stopTimes, feed.trips),
  )
  const shapes = deriveShapes(feed.shapes, SHAPE_TOLERANCE_METERS)
  const routeDirections = deriveRouteDirections(feed.trips)
  console.log(
    `derived stop_routes=${stopRoutes.length} route_stops=${routeStops.length} ` +
      `shapes=${shapes.length} route_shapes=${routeShapes.length} ` +
      `route_directions=${routeDirections.length}`,
  )

  await mkdir(path.dirname(OUT), { recursive: true })
  // Only replaces the committed database once the new one passes its checks.
  const building = `${OUT}.new`
  await rm(building, { force: true })

  const db = new DatabaseSync(building)
  const counts = emitDatabase(db, {
    stops: feed.stops,
    routes: feed.routes,
    stopRoutes,
    routeStops,
    shapes,
    routeShapes,
    routeDirections,
    lastService: deriveLastService(
      feed.stopTimes,
      feed.trips,
      feed.calendar,
      feed.calendarDates,
    ),
    newestStart: newestScheduleStart(feed.calendar),
    feedStartDate: feed.feedInfo[0]?.feed_start_date,
    feedEndDate: feed.feedInfo[0]?.feed_end_date,
  })

  // publish.mjs checks this too, but here it is easier to see what went wrong.
  const floorCounts = db.prepare(FLOOR_COUNTS).get()
  const { generated_at: builtAt } = db
    .prepare("SELECT generated_at FROM meta")
    .get()
  db.close()
  if (!meetsFloor(floorCounts)) {
    throw new Error(
      `Built database fails the floor — ${JSON.stringify(floorCounts)}. ` +
        "Either the upstream feed is truncated or this script stopped deriving something.",
    )
  }

  await rename(building, OUT)
  await writeFile(
    path.join(path.dirname(OUT), "gtfs.json"),
    `{ "builtAt": "${builtAt}" }\n`,
  )

  console.log("--- built ---")
  // Rows for unknown stops are the first sign that the feed changed its ids.
  const relationshipNote = (orphaned, deduplicated) => {
    const notes = []
    if (orphaned > 0) notes.push(`${orphaned} orphaned`)
    if (deduplicated > 0) notes.push(`${deduplicated} de-duplicated`)
    return notes.length === 0 ? "" : `(${notes.join(", ")})`
  }
  console.log(
    "stops       ",
    counts.stops,
    `(dropped ${counts.duplicateStopsDropped} duplicate _merge rows, ` +
      `${counts.stopsEnding} not in the newest schedule)`,
  )
  console.log("routes      ", counts.routes)
  console.log(
    `stop_routes  ${counts.stopRoutes} ${relationshipNote(counts.stopRoutesOrphaned, counts.stopRoutesDeduplicated)}`.trimEnd(),
  )
  console.log(
    `route_stops  ${counts.routeStops} ${relationshipNote(counts.routeStopsOrphaned, 0)}`.trimEnd(),
  )
  console.log("shapes      ", counts.shapes)
  console.log(
    `route_shapes ${counts.routeShapes} ${relationshipNote(counts.routeShapesOrphaned, 0)}`.trimEnd(),
  )
  console.log(
    `route_directions ${counts.routeDirections} ${relationshipNote(counts.routeDirectionsOrphaned, 0)}`.trimEnd(),
  )
  console.log(
    "feed valid  ",
    feed.feedInfo[0]?.feed_start_date,
    "->",
    feed.feedInfo[0]?.feed_end_date,
  )
  console.log(`wrote ${OUT}`)
}

main().catch(error => {
  console.error(error)
  process.exit(1)
})
