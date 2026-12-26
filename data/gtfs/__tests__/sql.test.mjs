import { test, describe, before } from "node:test"
import assert from "node:assert/strict"
import { emitDatabase } from "../../../scripts/build-gtfs/emit.mjs"
import { DatabaseSync } from "node:sqlite"
import path from "node:path"
import { existsSync, readFileSync } from "node:fs"
import {
  FEED_END_DATE,
  ROUTE_BY_ID,
  ROUTE_STOPS,
  SEARCH_BY_NAME,
  SEARCH_BY_CODE,
  SEARCH_ROUTES,
  STOPS_WITH_APOSTROPHE,
  ROUTE_SHAPES,
  SHAPE_BY_ID,
  DIRECTION_HEADSIGNS,
  NEARBY_IN_BOX,
  routesForStopsSql,
  stopsByCodesSql,
  stopsByIdsSql,
} from "../sql.ts"
import { COUNTED, FLOOR, FLOOR_COUNTS, meetsFloor } from "../schema.ts"
import { matchesWords, toFtsQuery, toLikeQuery } from "../searchTerms.ts"
import { decodePolyline } from "../polyline.ts"

const DB = path.resolve(import.meta.dirname, "../../../assets/db/gtfs.db")

/** An id that no stop in the database has. */
function unusedStopId(db, candidate) {
  const ids = new Set(
    db
      .prepare("SELECT stop_id FROM stops")
      .all()
      .map(r => r.stop_id),
  )
  let id = candidate
  while (ids.has(id)) id += "-x"
  return id
}

/** The same, for a code. */
function unusedStopCode(db, candidate) {
  const codes = new Set(
    db
      .prepare("SELECT stop_code FROM stops")
      .all()
      .map(r => r.stop_code),
  )
  let code = candidate
  while (codes.has(code)) code += "-x"
  return code
}

/** For tests where it makes no difference which schedule runs. */
const ANY_DAY = "20270101"

describe("gtfs sql", () => {
  let db

  before(() => {
    if (!existsSync(DB)) {
      throw new Error("assets/db/gtfs.db missing — run: npm run build:gtfs")
    }
    db = new DatabaseSync(DB, { readOnly: true })
  })

  test("finds stops by name fragment", () => {
    // Whatever the current feed calls its stops.
    const stops = db.prepare("SELECT stop_id, stop_name FROM stops").all()
    const stop = stops.find(s => /[A-Za-z]{4,}/.test(s.stop_name))
    assert.ok(
      stop,
      "expected at least one stop with an alphabetic name fragment",
    )
    const word = stop.stop_name.match(/[A-Za-z]{4,}/)[0]

    const query = toFtsQuery(word)
    assert.ok(query, "expected a runnable query for a real word")
    const rows = db.prepare(SEARCH_BY_NAME).all(query.match, 50)
    assert.ok(rows.some(r => r.stop_id === stop.stop_id))
    assert.ok(
      rows.every(r => r.stop_name.toUpperCase().includes(word.toUpperCase())),
    )
  })

  test("finds a stop by its exact code", () => {
    const stop = db
      .prepare(
        "SELECT stop_id, stop_code, lat FROM stops WHERE stop_code != '' LIMIT 1",
      )
      .get()
    assert.ok(stop, "expected at least one stop with a stop_code")
    const row = db.prepare(SEARCH_BY_CODE).get(stop.stop_code)
    assert.equal(row.stop_id, stop.stop_id)
    assert.ok(typeof row.lat === "number")
  })

  test("the shipped asset holds one stop per stop_code", () => {
    // The feed has some stops twice. The build drops the second one.
    const duplicated = db
      .prepare(
        "SELECT stop_code FROM stops WHERE stop_code != '' GROUP BY stop_code HAVING COUNT(*) > 1",
      )
      .all()
    assert.deepEqual(duplicated, [])
  })

  test("answers a code lookup the same way however many rows carry the code", () => {
    // Even with two stops for a code, it always has to be the same one.
    const code = db
      .prepare("SELECT stop_code FROM stops WHERE stop_code != '' LIMIT 1")
      .get().stop_code
    const ordered = db
      .prepare(
        `SELECT stop_id FROM stops WHERE stop_code = ? ORDER BY LENGTH(stop_id), stop_id`,
      )
      .all(code)
    assert.equal(
      db.prepare(SEARCH_BY_CODE).get(code).stop_id,
      ordered[0].stop_id,
    )
  })

  test("returns nothing for an unknown code", () => {
    const code = unusedStopCode(db, "nonexistent-code")
    assert.equal(db.prepare(SEARCH_BY_CODE).get(code), undefined)
  })

  test("looks up several stops by id regardless of location", () => {
    const [a, b] = db.prepare("SELECT stop_id FROM stops LIMIT 2").all()
    const rows = db.prepare(stopsByIdsSql(2)).all(a.stop_id, b.stop_id)
    assert.equal(rows.length, 2)
    assert.deepEqual(
      rows.map(r => r.stop_id).sort(),
      [a.stop_id, b.stop_id].sort(),
    )
  })

  test("id lookup tolerates ids that do not exist", () => {
    const real = db.prepare("SELECT stop_id FROM stops LIMIT 1").get()
    const ghost = unusedStopId(db, "ghost")
    const rows = db.prepare(stopsByIdsSql(2)).all(real.stop_id, ghost)
    assert.equal(rows.length, 1)
  })

  test("looks up several stops by code, also after their id has changed", () => {
    const renamed = db
      .prepare("SELECT * FROM stops WHERE stop_id <> stop_code LIMIT 1")
      .get()
    const other = db
      .prepare("SELECT * FROM stops WHERE stop_id = stop_code LIMIT 1")
      .get()
    const ghost = unusedStopCode(db, "ghost")
    const rows = db
      .prepare(stopsByCodesSql(3))
      .all(renamed.stop_code, other.stop_code, ghost)
    assert.deepEqual(
      rows.map(row => row.stop_id).sort(),
      [renamed.stop_id, other.stop_id].sort(),
    )
  })

  test("bounding box selects stops near a point", () => {
    const stop = db.prepare("SELECT stop_id, lat, lon FROM stops LIMIT 1").get()
    const rows = db
      .prepare(NEARBY_IN_BOX)
      .all(
        stop.lat - 0.005,
        stop.lat + 0.005,
        stop.lon - 0.005,
        stop.lon + 0.005,
      )
    assert.ok(rows.some(r => r.stop_id === stop.stop_id))
  })

  test("lists routes serving a stop, ordered numerically", () => {
    const withRoutes = db
      .prepare(
        "SELECT stop_id FROM stop_routes GROUP BY stop_id HAVING COUNT(*) > 2 LIMIT 1",
      )
      .get()
    const rows = db.prepare(routesForStopsSql(1)).all(withRoutes.stop_id)
    assert.ok(rows.length > 2)
    assert.ok(rows.every(r => r.stop_id === withRoutes.stop_id))
    const numeric = rows.map(r => Number(r.short_name)).filter(Number.isFinite)
    assert.deepEqual(
      numeric,
      [...numeric].sort((a, b) => a - b),
    )
  })

  test("lists routes for several stops in a single query", () => {
    const ids = db
      .prepare("SELECT stop_id FROM stop_routes GROUP BY stop_id LIMIT 3")
      .all()
      .map(r => r.stop_id)
    assert.equal(ids.length, 3)

    const rows = db.prepare(routesForStopsSql(ids.length)).all(...ids)

    for (const id of ids) assert.ok(rows.some(r => r.stop_id === id))
    assert.ok(rows.every(r => ids.includes(r.stop_id)))
  })

  test("reads the last day the shipped feed is valid through", () => {
    // Any date will do, as long as the app can read it.
    const row = db.prepare(FEED_END_DATE).get()
    assert.ok(row, "expected a meta row in the built database")
    assert.match(row.feed_end_date, /^\d{8}$/)
  })

  test("every route direction the asset lists is drawn with a shape it carries", () => {
    const dangling = db
      .prepare(
        "SELECT COUNT(*) AS n FROM route_shapes rs " +
          "LEFT JOIN shapes s ON s.shape_id = rs.shape_id WHERE s.shape_id IS NULL",
      )
      .get()
    assert.equal(dangling.n, 0)
  })

  test("most of the feed’s routes can be drawn in both directions", () => {
    // Not all of them: some routes only go one way.
    const routes = db.prepare("SELECT COUNT(*) AS n FROM routes").get().n
    const drawn = db
      .prepare("SELECT COUNT(DISTINCT route_id) AS n FROM route_shapes")
      .get().n
    assert.ok(
      drawn > routes * 0.9,
      `only ${drawn} of ${routes} routes have a shape`,
    )
  })

  test("a route direction resolves to a polyline that decodes to points on Oahu", () => {
    const direction = db.prepare(ROUTE_SHAPES).get("1", ANY_DAY)
    assert.ok(direction, "expected route 1 to carry a shape")

    const row = db.prepare(SHAPE_BY_ID).get(direction.shape_id)
    assert.ok(row, "expected the named shape to be in the shapes table")

    const points = decodePolyline(row.polyline)
    assert.ok(points.length > 1, "expected a line rather than a point")
    for (const point of points) {
      assert.ok(
        point.lat > 21.2 && point.lat < 21.8,
        `lat off Oahu: ${point.lat}`,
      )
      assert.ok(
        point.lon > -158.3 && point.lon < -157.6,
        `lon off Oahu: ${point.lon}`,
      )
    }
  })

  test("search treats FTS5 operators and punctuation as literal text without throwing", () => {
    // Each of these would be a syntax error for SQLite if it got there.
    for (const input of [
      "AND",
      "OR",
      "NEAR",
      "foo AND bar",
      "ala-moana",
      "-lagoon",
      'kalihi"quote',
    ]) {
      const query = toFtsQuery(input)
      assert.ok(query, `expected a runnable query for ${JSON.stringify(input)}`)
      assert.doesNotThrow(() => db.prepare(SEARCH_BY_NAME).all(query.match, 5))
    }
  })
})

describe("the bundled database", () => {
  test("was built when gtfs.json says it was", () => {
    const db = new DatabaseSync(DB, { readOnly: true })
    const { generated_at } = db.prepare("SELECT generated_at FROM meta").get()
    db.close()
    const { builtAt } = JSON.parse(
      readFileSync(path.join(path.dirname(DB), "gtfs.json"), "utf8"),
    )
    assert.equal(builtAt, generated_at)
  })
})

describe("the floor", () => {
  /** With room to spare, or losing one route would stop all updates. */
  test("the bundled database clears it, with room to spare", () => {
    const db = new DatabaseSync(DB, { readOnly: true })
    const counts = db.prepare(FLOOR_COUNTS).get()
    db.close()

    assert.ok(
      meetsFloor(counts),
      `bundled asset fails the floor: ${JSON.stringify(counts)}`,
    )
    assert.ok(
      counts.stops > FLOOR.stops * 1.2,
      `floor of ${FLOOR.stops} stops is too close to the feed's ${counts.stops}`,
    )
  })

  test("rejects a database short on any one table", () => {
    const ample = {
      stops: 3800,
      routes: 120,
      stopRoutes: 18000,
      routeStops: 9200,
      shapes: 532,
      routeShapes: 236,
      routeDirections: 333,
      searchable: 2200,
    }
    assert.equal(meetsFloor(ample), true)
    for (const name of COUNTED) {
      assert.equal(meetsFloor({ ...ample, [name]: 40 }), false, name)
    }
  })
})

describe("toFtsQuery", () => {
  test("returns null for empty input", () => {
    assert.equal(toFtsQuery(""), null)
  })

  test("returns null for input that reduces to nothing", () => {
    assert.equal(toFtsQuery("*"), null)
    assert.equal(toFtsQuery('""'), null)
    assert.equal(toFtsQuery("   "), null)
  })

  test("quotes and wildcards each term", () => {
    assert.deepEqual(toFtsQuery("foo bar"), { match: '"foo"* AND "bar"*' })
  })

  test("strips embedded quotes and asterisks before quoting", () => {
    assert.deepEqual(toFtsQuery('kalihi"quote'), {
      match: '"kalihi"* AND "quote"*',
    })
    assert.deepEqual(toFtsQuery("wild*card"), { match: '"wild"* AND "card"*' })
  })

  test("wraps the match text so it cannot be bound to SQLite directly", () => {
    // An object can't be bound, so forgetting to check for null fails here.
    const query = toFtsQuery("kalihi")
    assert.ok(query)
    assert.equal(typeof query.match, "string")
  })
})

describe("route search", () => {
  let db

  before(() => {
    if (!existsSync(DB)) {
      throw new Error("assets/db/gtfs.db missing — run: npm run build:gtfs")
    }
    db = new DatabaseSync(DB, { readOnly: true })
  })

  const search = (input, limit = 30) => {
    const like = toLikeQuery(input)
    if (like === null) return []
    return db
      .prepare(SEARCH_ROUTES)
      .all(like.anywhere, like.anywhere, like.exact, like.prefix, limit)
  }

  test("finds a route by its number", () => {
    const route = db
      .prepare("SELECT short_name FROM routes WHERE short_name <> '' LIMIT 1")
      .get()
    assert.ok(route, "expected at least one route with a number")

    const found = search(route.short_name)
    assert.ok(
      found.some(r => r.short_name === route.short_name),
      `searching ${route.short_name} did not return it`,
    )
  })

  test("finds a route by its name", () => {
    const route = db
      .prepare(
        "SELECT route_id, long_name FROM routes WHERE long_name LIKE '%_ _%' LIMIT 1",
      )
      .get()
    assert.ok(route, "expected a route whose name has more than one word")
    const word = route.long_name.match(/[A-Za-z]{4,}/)[0]

    const found = search(word)
    assert.ok(found.length > 0, `searching ${word} returned nothing`)
    for (const r of found) {
      const haystack = `${r.short_name} ${r.long_name}`.toLowerCase()
      assert.ok(
        haystack.includes(word.toLowerCase()),
        `${r.long_name} does not contain ${word}`,
      )
    }
  })

  test("prefers an exact number match over a substring", () => {
    // There are also routes 401, 402 and 403.
    const rows = db
      .prepare("SELECT short_name FROM routes WHERE short_name <> ''")
      .all()
    const names = rows.map(r => r.short_name)
    const exact = names.find(name =>
      names.some(other => other !== name && other.startsWith(name)),
    )
    assert.ok(exact, "expected a route number that is a prefix of another")

    const found = search(exact)
    assert.equal(found[0].short_name, exact)
  })

  test("does not match a route by its route_id", () => {
    // Route ids aren't the numbers on the buses. Id 40 is route C, for example.
    const liar = db
      .prepare(
        `
        SELECT route_id, short_name, long_name FROM routes
        WHERE instr(lower(short_name), lower(route_id)) = 0
          AND instr(lower(long_name), lower(route_id)) = 0
        LIMIT 1
      `,
      )
      .get()
    assert.ok(liar, "expected a route whose id appears in neither of its names")

    const found = search(liar.route_id)
    assert.ok(
      !found.some(r => r.route_id === liar.route_id),
      `searching ${liar.route_id} returned the route whose id that is (${liar.short_name})`,
    )
  })

  test("an empty query returns nothing", () => {
    assert.deepEqual(search(""), [])
    assert.deepEqual(search("   "), [])
  })

  test("a wildcard in the query is not a wildcard", () => {
    // Unescaped, it would match every route.
    const all = db.prepare("SELECT count(*) AS c FROM routes").get().c
    assert.ok(search("%").length < all)
    assert.ok(search("_").length < all)
  })
})

describe("Hawaiian spelling", () => {
  let db

  before(() => {
    db = new DatabaseSync(DB, { readOnly: true })
  })

  const stopNames = input =>
    db
      .prepare(SEARCH_BY_NAME)
      .all(toFtsQuery(input).match, 500)
      .map(row => row.stop_name)
      .sort()

  const routeNames = input => {
    const like = toLikeQuery(input)
    return db
      .prepare(SEARCH_ROUTES)
      .all(like.anywhere, like.anywhere, like.exact, like.prefix, 500)
      .map(row => row.long_name)
      .sort()
  }

  test("finds stops the feed spells without okinas or macrons", () => {
    for (const [typed, plain] of [
      ["Kāneʻohe", "kaneohe"],
      ["Kapiʻolani", "kapiolani"],
      ["Kapi’olani", "kapiolani"],
      ["Kapi'olani bl", "kapiolani bl"],
    ]) {
      const expected = stopNames(plain)
      assert.ok(expected.length > 0, plain)
      assert.deepEqual(stopNames(typed), expected, typed)
    }
  })

  test("finds stops the feed spells with an apostrophe", () => {
    const names = db
      .prepare(STOPS_WITH_APOSTROPHE)
      .all()
      .map(row => row.stop_name)
    for (const [typed, expected] of [
      ["Hoʻopili", "HONOULIULI HO'OPILI STATION"],
      ["Ho’opili station", "HONOULIULI HO'OPILI STATION"],
      ["hoopili", "HONOULIULI HO'OPILI STATION"],
      ["kualakai", "KUALAKA'I EAST KAPOLEI STATION"],
      ["west oahu keone", "KEONE'AE U.H. WEST OAHU STATION"],
    ]) {
      const found = names.filter(name => matchesWords(name, typed))
      assert.deepEqual(found, [expected], typed)
    }
    assert.ok(!names.some(name => matchesWords(name, "opili")))
  })

  test("finds routes the feed spells without okinas or macrons", () => {
    for (const [typed, plain] of [
      ["Kāneʻohe", "kaneohe"],
      ["Waikīkī", "waikiki"],
    ]) {
      const expected = routeNames(plain)
      assert.ok(expected.length > 0, plain)
      assert.deepEqual(routeNames(typed), expected, typed)
    }
  })

  test("ignores a word that is only punctuation", () => {
    assert.deepEqual(stopNames("king + punchbowl"), stopNames("king punchbowl"))
    assert.equal(toFtsQuery("+ ʻ"), null)
  })
})

describe("toLikeQuery", () => {
  test("returns null when there is nothing to search for", () => {
    assert.equal(toLikeQuery(""), null)
    assert.equal(toLikeQuery("   "), null)
  })

  test("escapes the wildcards a rider might type", () => {
    assert.deepEqual(toLikeQuery("100%"), {
      anywhere: "%100\\%%",
      prefix: "100\\%%",
      // Compared with `=`, where a percent sign means itself.
      exact: "100%",
    })
  })

  test("trims, because a trailing space is not part of a route name", () => {
    assert.deepEqual(toLikeQuery("  A LINE "), {
      anywhere: "%A LINE%",
      prefix: "A LINE%",
      exact: "A LINE",
    })
  })
})

describe("route detail", () => {
  let db

  before(() => {
    if (!existsSync(DB)) {
      throw new Error("assets/db/gtfs.db missing — run: npm run build:gtfs")
    }
    db = new DatabaseSync(DB, { readOnly: true })
  })

  const someRouteId = () =>
    db.prepare("SELECT route_id FROM route_stops LIMIT 1").get().route_id

  test("ROUTE_BY_ID finds a route", () => {
    const id = someRouteId()
    const row = db.prepare(ROUTE_BY_ID).get(id)
    assert.equal(row.route_id, id)
    assert.equal(typeof row.short_name, "string")
    assert.equal(typeof row.long_name, "string")
  })

  test("ROUTE_BY_ID returns nothing for a route that is not there", () => {
    assert.equal(db.prepare(ROUTE_BY_ID).get("no-such-route"), undefined)
  })

  test("ROUTE_STOPS returns stops joined to their names", () => {
    const rows = db.prepare(ROUTE_STOPS).all(someRouteId(), ANY_DAY)
    assert.ok(rows.length > 0, "a real route should serve at least one stop")
    for (const row of rows) {
      assert.equal(typeof row.stop_name, "string")
      assert.notEqual(row.stop_name, "")
      assert.equal(typeof row.lat, "number")
      assert.equal(typeof row.seq, "number")
      assert.equal(typeof row.direction_id, "string")
    }
  })

  test("ROUTE_STOPS orders by seq within each direction", () => {
    const rows = db.prepare(ROUTE_STOPS).all(someRouteId(), ANY_DAY)
    const seen = new Map()
    for (const row of rows) {
      const previous = seen.get(row.direction_id)
      if (previous !== undefined) {
        assert.ok(
          row.seq > previous,
          `seq went ${previous} -> ${row.seq} within direction ${row.direction_id}`,
        )
      }
      seen.set(row.direction_id, row.seq)
    }
    assert.ok(seen.size > 0)
  })

  test("ROUTE_STOPS groups all of a direction together", () => {
    // The app groups the rows in one pass, so directions can't be mixed.
    const rows = db.prepare(ROUTE_STOPS).all(someRouteId(), ANY_DAY)
    const starts = []
    for (const [i, row] of rows.entries()) {
      if (i === 0 || rows[i - 1].direction_id !== row.direction_id)
        starts.push(row.direction_id)
    }
    assert.equal(
      starts.length,
      new Set(starts).size,
      "a direction appeared in two runs",
    )
  })

  test("ROUTE_STOPS returns nothing for a route that is not there", () => {
    assert.deepEqual(db.prepare(ROUTE_STOPS).all("no-such-route", ANY_DAY), [])
  })

  /**
   * The build numbers the stops from 0 without gaps, so a gap means that a stop was
   * lost afterwards. The row counts would hardly show it.
   */
  test("every directional pattern in the built asset covers every stop the route serves", () => {
    const patterns = db
      .prepare(
        "SELECT route_id, direction_id, valid_from, COUNT(*) AS n, MIN(seq) AS lo, MAX(seq) AS hi " +
          "FROM route_stops GROUP BY route_id, direction_id, valid_from",
      )
      .all()

    assert.ok(
      patterns.length > 0,
      "the asset should carry directional patterns at all",
    )

    const holed = patterns
      .filter(p => p.lo !== 0 || p.hi - p.lo + 1 !== p.n)
      .map(
        p =>
          `${p.route_id}/${p.direction_id}: ${p.n} stops numbered ${p.lo}..${p.hi}`,
      )

    assert.deepEqual(
      holed,
      [],
      "a gap in seq means a stop was dropped after numbering",
    )
  })

  test("a route has the list of the schedule that runs that day", () => {
    const memory = new DatabaseSync(":memory:")
    const list = (direction_id, valid_from, ...stopIds) =>
      stopIds.map((stop_id, seq) => ({
        route_id: "2",
        direction_id,
        valid_from,
        seq,
        stop_id,
      }))
    emitDatabase(memory, {
      stops: ["54", "55", "56"].map(id => ({
        stop_id: id,
        stop_code: id,
        stop_name: `STOP ${id}`,
        stop_lat: "21.3",
        stop_lon: "-157.8",
      })),
      routes: [{ route_id: "2" }],
      stopRoutes: [],
      routeStops: [
        ...list("0", "", "54", "55", "56"),
        ...list("0", "20261206", "54", "56"),
        ...list("1", "", "56", "54"),
      ],
      shapes: [
        { shape_id: "old", polyline: "" },
        { shape_id: "new", polyline: "" },
      ],
      routeShapes: [
        { route_id: "2", direction_id: "0", shape_id: "old" },
        {
          route_id: "2",
          direction_id: "0",
          valid_from: "20261206",
          shape_id: "new",
        },
      ],
    })
    const on = day => ({
      stops: memory
        .prepare(ROUTE_STOPS)
        .all("2", day)
        .map(row => `${row.direction_id}:${row.stop_id}`),
      shapes: memory
        .prepare(ROUTE_SHAPES)
        .all("2", day)
        .map(row => row.shape_id),
    })
    assert.deepEqual(on("20261205"), {
      stops: ["0:54", "0:55", "0:56", "1:56", "1:54"],
      shapes: ["old"],
    })
    assert.deepEqual(on("20261206"), {
      stops: ["0:54", "0:56", "1:56", "1:54"],
      shapes: ["new"],
    })
    memory.close()
  })

  /** The live data doesn't say which way a bus goes, only its headsign. */
  test("DIRECTION_HEADSIGNS returns the signs one route is run under", () => {
    const id = someRouteId()
    const rows = db.prepare(DIRECTION_HEADSIGNS).all(id)
    assert.ok(rows.length > 0, `route ${id} carries no headsigns`)
    for (const row of rows) {
      assert.equal(typeof row.direction_id, "string")
      assert.equal(typeof row.headsign, "string")
      assert.notEqual(row.headsign, "")
    }
  })

  test("DIRECTION_HEADSIGNS returns nothing for a route that is not there", () => {
    assert.deepEqual(db.prepare(DIRECTION_HEADSIGNS).all("no-such-route"), [])
  })

  test("a direction is signed with several headsigns, not one", () => {
    // Route 2 has five in one direction.
    const many = db
      .prepare(
        "SELECT route_id, direction_id, COUNT(*) AS n FROM route_directions " +
          "GROUP BY route_id, direction_id HAVING n > 1 LIMIT 1",
      )
      .get()
    assert.ok(many, "expected at least one direction signed more than one way")
  })

  test("every direction the asset can draw is also signed", () => {
    // Without any, the buses of both directions would be drawn. A few are fine.
    const drawn = db
      .prepare(
        "SELECT COUNT(*) AS n FROM (SELECT DISTINCT route_id, direction_id FROM route_stops)",
      )
      .get().n
    const signed = db
      .prepare(
        "SELECT COUNT(*) AS n FROM (SELECT DISTINCT rs.route_id, rs.direction_id FROM route_stops rs " +
          "JOIN route_directions rd ON rd.route_id = rs.route_id AND rd.direction_id = rs.direction_id)",
      )
      .get().n
    assert.ok(
      signed > drawn * 0.9,
      `only ${signed} of ${drawn} drawable directions are signed`,
    )
  })

  test("every route_directions row names a route the asset carries", () => {
    const orphans = db
      .prepare(
        "SELECT COUNT(*) AS n FROM route_directions rd " +
          "LEFT JOIN routes r ON r.route_id = rd.route_id WHERE r.route_id IS NULL",
      )
      .get().n
    assert.equal(orphans, 0)
  })

  test("every route_stops row points at a stop that exists", () => {
    // The app would leave these stops out without a word.
    const orphans = db
      .prepare(
        "SELECT COUNT(*) AS n FROM route_stops rs LEFT JOIN stops s ON s.stop_id = rs.stop_id WHERE s.stop_id IS NULL",
      )
      .get().n
    assert.equal(orphans, 0)
  })
})
