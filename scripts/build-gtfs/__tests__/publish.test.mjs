import { test, describe, before, after } from "node:test"
import assert from "node:assert/strict"
import { DatabaseSync } from "node:sqlite"
import { createHash } from "node:crypto"
import { mkdtemp, rm, readFile, readdir } from "node:fs/promises"
import { tmpdir } from "node:os"
import path from "node:path"
import { downgradeToV1, manifestNameFor, pkg } from "../publish.mjs"
import { emitDatabase } from "../emit.mjs"
import {
  SCHEMA_VERSION,
  FLOOR_COUNTS,
  meetsFloor,
} from "../../../data/gtfs/schema.ts"

/**
 * The first version of the app only reads "manifest.json", and ignores any that isn't
 * for its own schema. These check that it gets a database it can really open.
 */

const stops = Array.from({ length: 3801 }, (_, i) => ({
  stop_id: String(i),
  stop_code: String(i),
  stop_name: `STOP ${i}`,
  stop_lat: "21.3",
  stop_lon: "-157.85",
}))

const routes = Array.from({ length: 101 }, (_, i) => ({
  route_id: String(i),
  route_short_name: String(i),
  route_long_name: `Route ${i}`,
}))

const stopRoutes = Array.from({ length: 5001 }, (_, i) => ({
  stop_id: String(i % 3801),
  route_id: String(i % 101),
}))

const shapes = Array.from({ length: 401 }, (_, i) => ({
  shape_id: `s${i}`,
  polyline: "_p~iF~ps|U_ulLnnqC",
}))

const routeShapes = Array.from({ length: 151 }, (_, i) => ({
  route_id: String(i % 101),
  direction_id: String(Math.floor(i / 101)),
  shape_id: `s${i}`,
}))

const routeStops = Array.from({ length: 5001 }, (_, i) => ({
  route_id: String(i % 101),
  direction_id: "0",
  seq: i,
  stop_id: String(i % 3801),
}))

const routeDirections = Array.from({ length: 301 }, (_, i) => ({
  route_id: String(i % 101),
  direction_id: String(i % 2),
  headsign: `HEADSIGN ${i}`,
}))

/** What route 0 changes to, which is one stop less than it has now. */
const LATER_STOPS = routeStops
  .filter(row => row.route_id === "0")
  .slice(1)
  .map((row, seq) => ({ ...row, seq, valid_from: "20261206" }))

let work
let sourcePath

before(async () => {
  work = await mkdtemp(path.join(tmpdir(), "wheredabus-publish-"))
  sourcePath = path.join(work, "gtfs.db")

  const db = new DatabaseSync(sourcePath)
  emitDatabase(db, {
    stops,
    routes,
    stopRoutes,
    routeStops: [...routeStops, ...LATER_STOPS],
    shapes,
    routeShapes,
    routeDirections,
    feedStartDate: "20260701",
    feedEndDate: "20260822",
  })
  db.close()
})

after(async () => {
  await rm(work, { recursive: true, force: true })
})

describe("downgradeToV1", () => {
  test("leaves the source database untouched", async () => {
    const dest = path.join(work, "legacy-untouched.db")
    await downgradeToV1(sourcePath, dest)

    const source = new DatabaseSync(sourcePath, { readOnly: true })
    assert.equal(
      source.prepare("SELECT COUNT(*) AS n FROM shapes").get().n,
      401,
    )
    assert.equal(
      source.prepare("SELECT schema_version AS v FROM meta").get().v,
      SCHEMA_VERSION,
    )
    source.close()
  })

  test("has none of what the later schemas added", async () => {
    const dest = path.join(work, "legacy-tables.db")
    await downgradeToV1(sourcePath, dest)

    const db = new DatabaseSync(dest, { readOnly: true })
    const names = db
      .prepare("SELECT name FROM sqlite_master WHERE type = 'table'")
      .all()
      .map(row => row.name)
    const [stop] = db.prepare("SELECT * FROM stops LIMIT 1").all()
    db.close()

    assert.equal("last_service" in stop, false)
    assert.equal(names.includes("shapes"), false)
    assert.equal(names.includes("route_shapes"), false)
    assert.equal(names.includes("route_directions"), false)
  })

  /** The app reads this from the file, and refuses to open another version. */
  test("reports schema version 1, so an old binary will accept it", async () => {
    const dest = path.join(work, "legacy-version.db")
    await downgradeToV1(sourcePath, dest)

    const db = new DatabaseSync(dest, { readOnly: true })
    assert.equal(db.prepare("SELECT schema_version AS v FROM meta").get().v, 1)
    db.close()
  })

  test("keeps every table a v1 binary actually reads", async () => {
    const dest = path.join(work, "legacy-kept.db")
    await downgradeToV1(sourcePath, dest)

    const db = new DatabaseSync(dest, { readOnly: true })
    const counts = db
      .prepare(
        "SELECT (SELECT COUNT(*) FROM stops) AS stops, " +
          "(SELECT COUNT(*) FROM routes) AS routes, " +
          "(SELECT COUNT(*) FROM stop_routes) AS stopRoutes, " +
          "(SELECT COUNT(*) FROM route_stops) AS routeStops, " +
          "(SELECT COUNT(*) FROM stops_fts) AS fts",
      )
      .get()
    db.close()

    assert.equal(counts.stops, 3801)
    assert.equal(counts.routes, 101)
    assert.equal(counts.stopRoutes > 0, true)
    assert.equal(counts.routeStops, 5000)
    assert.equal(counts.fts, 3801)
  })

  test("has one list for each direction, from the newest schedule", async () => {
    const dest = path.join(work, "legacy-lists.db")
    await downgradeToV1(sourcePath, dest)

    const db = new DatabaseSync(dest, { readOnly: true })
    const rows = db
      .prepare("SELECT * FROM route_stops WHERE route_id = '0' ORDER BY seq")
      .all()
    db.close()

    assert.deepEqual(
      rows.map(row => row.stop_id),
      LATER_STOPS.map(row => row.stop_id),
    )
    assert.deepEqual(Object.keys(rows[0]), [
      "route_id",
      "direction_id",
      "seq",
      "stop_id",
    ])
  })

  test("is smaller than the build it came from", async () => {
    const dest = path.join(work, "legacy-size.db")
    await downgradeToV1(sourcePath, dest)

    const [before, after] = await Promise.all([
      readFile(sourcePath),
      readFile(dest),
    ])
    assert.ok(
      after.length < before.length,
      `expected the v1 file to shed the shape tables' pages: ${before.length} -> ${after.length}`,
    )
  })

  test("the current build clears the floor that the v1 file cannot be asked about", () => {
    const db = new DatabaseSync(sourcePath, { readOnly: true })
    const counts = db.prepare(FLOOR_COUNTS).get()
    db.close()
    assert.equal(meetsFloor(counts), true)
  })
})

describe("manifestNameFor", () => {
  /** Phones already have these names. The app builds the same ones. */
  test("v1 keeps the unsuffixed name every shipped binary asks for", () => {
    assert.equal(manifestNameFor(1), "manifest.json")
  })

  test("every later schema gets a name of its own", () => {
    assert.equal(manifestNameFor(2), "manifest-v2.json")
    assert.equal(manifestNameFor(3), "manifest-v3.json")
  })
})

describe("package stages both generations", () => {
  let dist
  let staged

  before(async () => {
    dist = path.join(work, "dist")
    staged = await pkg("feed-sha", { built: sourcePath, dist })
  })

  test("writes a manifest for the current schema and one for v1", async () => {
    const names = await readdir(dist)
    assert.ok(names.includes("manifest.json"), names.join(", "))
    assert.ok(names.includes(manifestNameFor(SCHEMA_VERSION)), names.join(", "))
  })

  test("each manifest names a database that was actually staged", async () => {
    const names = await readdir(dist)
    assert.ok(names.includes(staged.current.file), names.join(", "))
    assert.ok(names.includes(staged.legacy.file), names.join(", "))
  })

  test("the unsuffixed manifest describes the v1 generation", async () => {
    const manifest = JSON.parse(
      await readFile(path.join(dist, "manifest.json"), "utf8"),
    )
    assert.equal(manifest.schemaVersion, 1)
    assert.match(manifest.file, /^gtfs-v1-/)
  })

  test("the current schema’s manifest describes the current generation", async () => {
    const manifest = JSON.parse(
      await readFile(path.join(dist, manifestNameFor(SCHEMA_VERSION)), "utf8"),
    )
    assert.equal(manifest.schemaVersion, SCHEMA_VERSION)
    assert.match(manifest.file, new RegExp(`^gtfs-v${SCHEMA_VERSION}-`))
  })

  /** Otherwise every check would find a changed feed. */
  test("both generations describe the same feed and the same build", async () => {
    const [legacy, current] = await Promise.all([
      readFile(path.join(dist, "manifest.json"), "utf8"),
      readFile(path.join(dist, manifestNameFor(SCHEMA_VERSION)), "utf8"),
    ]).then(files => files.map(text => JSON.parse(text)))

    assert.equal(legacy.builtAt, current.builtAt)
    assert.equal(legacy.sourceSha256, current.sourceSha256)
    assert.equal(legacy.feedEndDate, current.feedEndDate)
  })

  test("each manifest’s hash and size match the file it names", async () => {
    for (const name of ["manifest.json", manifestNameFor(SCHEMA_VERSION)]) {
      const manifest = JSON.parse(await readFile(path.join(dist, name), "utf8"))
      const bytes = await readFile(path.join(dist, manifest.file))
      assert.equal(bytes.length, manifest.bytes, name)
      assert.equal(
        createHash("sha256").update(bytes).digest("hex"),
        manifest.sha256,
        name,
      )
    }
  })

  test("the staged v1 database really is schema v1", async () => {
    const db = new DatabaseSync(path.join(dist, staged.legacy.file), {
      readOnly: true,
    })
    assert.equal(db.prepare("SELECT schema_version AS v FROM meta").get().v, 1)
    db.close()
  })

  test("leaves no intermediate file behind for the release upload to find", async () => {
    const names = await readdir(dist)
    assert.equal(names.includes("gtfs-v1-source.db"), false, names.join(", "))
  })
})
