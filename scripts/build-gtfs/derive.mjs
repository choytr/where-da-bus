/**
 * Works out what the app needs from the feed: 85 MB of trips and points become
 * about 1 MB. Reads and writes nothing, so it can be tested with a few rows.
 */

import { simplify } from "./simplify.mjs"
import { encodePolyline } from "../../data/gtfs/polyline.ts"

/** Reads CSV with quoted fields. GTFS quotes the ones that contain a comma. */
export function parseCsv(text) {
  const rows = []
  let field = ""
  let record = []
  let inQuotes = false

  for (let i = 0; i < text.length; i += 1) {
    const char = text[i]

    if (inQuotes) {
      if (char === '"') {
        if (text[i + 1] === '"') {
          field += '"'
          i += 1
        } else {
          inQuotes = false
        }
      } else {
        field += char
      }
      continue
    }

    if (char === '"') {
      inQuotes = true
    } else if (char === ",") {
      record.push(field)
      field = ""
    } else if (char === "\n") {
      record.push(field)
      rows.push(record)
      record = []
      field = ""
    } else if (char !== "\r") {
      field += char
    }
  }

  if (field !== "" || record.length > 0) {
    record.push(field)
    rows.push(record)
  }

  if (rows.length === 0) return []

  const header = rows[0].map((name, index) =>
    index === 0 ? name.replace(/^\uFEFF/, "") : name,
  )

  return rows
    .slice(1)
    .filter(cells => cells.some(cell => cell !== ""))
    .map(cells => {
      const row = {}
      header.forEach((name, index) => {
        row[name] = cells[index] ?? ""
      })
      return row
    })
}

/** Fails on a missing value, which would otherwise end up in the database. */
export function requireField(row, field, index, source) {
  const value = row[field]
  if (value === undefined || value === "") {
    throw new Error(
      `Invalid ${source} row ${index}: missing required field "${field}"`,
    )
  }
  return value
}

/** The same, for a number. */
export function requireNumberField(row, field, index, source) {
  const raw = requireField(row, field, index, source)
  const value = Number(raw)
  if (!Number.isFinite(value)) {
    throw new Error(
      `Invalid ${source} row ${index}: field "${field}" is "${raw}", not a number`,
    )
  }
  return value
}

function tripToRoute(tripsRows) {
  const map = new Map()
  tripsRows.forEach((trip, index) => {
    const tripId = requireField(trip, "trip_id", index, "trips.txt")
    requireField(trip, "route_id", index, "trips.txt")
    map.set(tripId, trip)
  })
  return map
}

/** Between ids that are joined into one key. Unlike a space, it can't be in an id. */
const KEY_SEP = "\0"

/** Which routes serve which stops. */
export function deriveStopRoutes(stopTimesRows, tripsRows) {
  const trips = tripToRoute(tripsRows)
  const seen = new Set()

  stopTimesRows.forEach((stopTime, index) => {
    const tripId = requireField(stopTime, "trip_id", index, "stop_times.txt")
    requireField(stopTime, "stop_id", index, "stop_times.txt")
    const trip = trips.get(tripId)
    if (trip === undefined) return
    seen.add(`${stopTime.stop_id}${KEY_SEP}${trip.route_id}`)
  })

  return [...seen]
    .map(key => {
      const [stop_id, route_id] = key.split(KEY_SEP)
      return { stop_id, route_id }
    })
    .sort(
      (a, b) =>
        a.stop_id.localeCompare(b.stop_id) ||
        a.route_id.localeCompare(b.route_id),
    )
}

/**
 * What the buses of each direction say on the front. There can be several, and
 * they match the live data exactly, so they must not be cleaned up.
 */
export function deriveRouteDirections(tripsRows) {
  const seen = new Set()

  tripsRows.forEach((trip, index) => {
    const routeId = requireField(trip, "route_id", index, "trips.txt")
    const directionId = trip.direction_id ?? ""
    const headsign = trip.trip_headsign ?? ""
    // GTFS allows this, but such a trip says nothing about its direction.
    if (directionId === "" || headsign === "") return
    seen.add(`${routeId}${KEY_SEP}${directionId}${KEY_SEP}${headsign}`)
  })

  return [...seen].sort().map(key => {
    const [route_id, direction_id, headsign] = key.split(KEY_SEP)
    return { route_id, direction_id, headsign }
  })
}

/**
 * The trip that stands for each direction of a route: the one with the most
 * stops, because some trips turn around early. The keys are route and direction.
 */
export function representativeTrips(stopTimesRows, tripsRows) {
  const trips = tripToRoute(tripsRows)

  const countByTrip = new Map()
  stopTimesRows.forEach((stopTime, index) => {
    const tripId = requireField(stopTime, "trip_id", index, "stop_times.txt")
    countByTrip.set(tripId, (countByTrip.get(tripId) ?? 0) + 1)
  })

  const bestTrip = new Map()
  for (const [tripId, count] of countByTrip) {
    const trip = trips.get(tripId)
    if (trip === undefined) continue
    const key = `${trip.route_id}${KEY_SEP}${trip.direction_id ?? ""}`
    const current = bestTrip.get(key)
    if (current === undefined || count > current.count) {
      bestTrip.set(key, { count, tripId })
    }
  }

  const representatives = new Map()
  for (const [key, { tripId }] of bestTrip) representatives.set(key, tripId)
  return representatives
}

/** The line of each direction. Left out if its trip has none. */
export function deriveRouteShapes(tripsRows, representatives) {
  const trips = tripToRoute(tripsRows)

  const out = []
  for (const key of [...representatives.keys()].sort()) {
    const trip = trips.get(representatives.get(key))
    const shapeId = trip?.shape_id ?? ""
    if (shapeId === "") continue
    const [route_id, direction_id] = key.split(KEY_SEP)
    out.push({ route_id, direction_id, shape_id: shapeId })
  }
  return out
}

/**
 * Every line in the feed, not only those of the trips above: a live arrival
 * names the exact line that its bus takes.
 */
export function deriveShapes(shapesRows, toleranceMeters) {
  const bySequence = new Map()
  shapesRows.forEach((row, index) => {
    const shapeId = requireField(row, "shape_id", index, "shapes.txt")
    const lat = requireNumberField(row, "shape_pt_lat", index, "shapes.txt")
    const lon = requireNumberField(row, "shape_pt_lon", index, "shapes.txt")
    const order = requireNumberField(
      row,
      "shape_pt_sequence",
      index,
      "shapes.txt",
    )
    if (!bySequence.has(shapeId)) bySequence.set(shapeId, [])
    bySequence.get(shapeId).push({ order, lat, lon })
  })

  const out = []
  for (const shapeId of [...bySequence.keys()].sort()) {
    const ordered = bySequence.get(shapeId).sort((a, b) => a.order - b.order)
    const thinned = simplify(ordered, toleranceMeters)
    out.push({ shape_id: shapeId, polyline: encodePolyline(thinned) })
  }
  return out
}

const DAYS = [
  "sunday",
  "monday",
  "tuesday",
  "wednesday",
  "thursday",
  "friday",
  "saturday",
]

/** Every day from one YYYYMMDD to another, with its number in the week. */
function* daysBetween(first, last) {
  const [year, month, day] = [
    first.slice(0, 4),
    first.slice(4, 6),
    first.slice(6),
  ].map(Number)
  for (let offset = 0; ; offset += 1) {
    const date = new Date(Date.UTC(year, month - 1, day + offset))
    const text = date.toISOString().slice(0, 10).replaceAll("-", "")
    if (text > last) return
    yield { date: text, weekday: date.getUTCDay() }
  }
}

/** The last day that each service runs, as YYYYMMDD. */
function lastDays(calendarRows, calendarDatesRows) {
  const dates = new Map()
  const datesOf = serviceId => {
    if (!dates.has(serviceId)) dates.set(serviceId, new Set())
    return dates.get(serviceId)
  }
  calendarRows.forEach((row, index) => {
    const field = name => requireField(row, name, index, "calendar.txt")
    const service = datesOf(field("service_id"))
    for (const day of daysBetween(field("start_date"), field("end_date"))) {
      if (row[DAYS[day.weekday]] === "1") service.add(day.date)
    }
  })
  calendarDatesRows.forEach((row, index) => {
    const field = name => requireField(row, name, index, "calendar_dates.txt")
    const service = datesOf(field("service_id"))
    if (field("exception_type") === "1") service.add(field("date"))
    else service.delete(field("date"))
  })
  return new Map(
    [...dates]
      .filter(([, days]) => days.size > 0)
      .map(([serviceId, days]) => [serviceId, [...days].sort().at(-1)]),
  )
}

/** The last day that a bus stops at each stop. Without the stops that have none. */
export function deriveLastService(
  stopTimesRows,
  tripsRows,
  calendarRows,
  calendarDatesRows,
) {
  const trips = tripToRoute(tripsRows)
  const lastDayOf = lastDays(calendarRows, calendarDatesRows)
  const lastService = new Map()
  for (const { trip_id, stop_id } of stopTimesRows) {
    const day = lastDayOf.get(trips.get(trip_id)?.service_id)
    if (day === undefined) continue
    if (day > (lastService.get(stop_id) ?? "")) lastService.set(stop_id, day)
  }
  return lastService
}

/**
 * The first day of the newest schedule. The feed often has two, one after the
 * other, and a stop without service from this day on isn't in the newer one.
 */
export function newestScheduleStart(calendarRows) {
  const lastEnd = calendarRows
    .map(row => row.end_date)
    .sort()
    .at(-1)
  return calendarRows
    .filter(row => row.end_date === lastEnd)
    .map(row => row.start_date)
    .sort()[0]
}

/** The stops of each direction, in order. */
export function deriveRouteStops(stopTimesRows, tripsRows) {
  const keptTrips = new Map()
  for (const [key, tripId] of representativeTrips(stopTimesRows, tripsRows)) {
    keptTrips.set(tripId, key)
  }

  const sequences = new Map()
  stopTimesRows.forEach((stopTime, index) => {
    const key = keptTrips.get(stopTime.trip_id)
    if (key === undefined) return
    requireField(stopTime, "stop_id", index, "stop_times.txt")
    const order = requireNumberField(
      stopTime,
      "stop_sequence",
      index,
      "stop_times.txt",
    )
    if (!sequences.has(key)) sequences.set(key, [])
    sequences.get(key).push({ order, stop_id: stopTime.stop_id })
  })

  const out = []
  for (const key of [...sequences.keys()].sort()) {
    const [route_id, direction_id] = key.split(KEY_SEP)
    const ordered = sequences.get(key).sort((a, b) => a.order - b.order)
    ordered.forEach((entry, index) => {
      out.push({ route_id, direction_id, seq: index, stop_id: entry.stop_id })
    })
  }
  return out
}

/** The trips of the older schedules and of the newest one, and when each starts. */
function tripsBySchedule(tripsRows, calendarRows) {
  const start = newestScheduleStart(calendarRows)
  const servicesWhere = isIn =>
    new Set(calendarRows.filter(isIn).map(row => row.service_id))
  const older = servicesWhere(row => row.start_date < start)
  const newest = servicesWhere(row => row.end_date >= start)
  return [
    { from: "", trips: tripsRows.filter(trip => older.has(trip.service_id)) },
    {
      from: start,
      trips: tripsRows.filter(trip => newest.has(trip.service_id)),
    },
  ]
}

/**
 * The stops and the line of each direction, once for each schedule it is in.
 * `valid_from` is empty on the first, so that every day has one.
 */
export function deriveRouteLists(stopTimesRows, tripsRows, calendarRows) {
  const routeStops = []
  const routeShapes = []
  const seen = new Set()
  for (const { from, trips } of tripsBySchedule(tripsRows, calendarRows)) {
    // The same trips for both, so that the line goes past the stops.
    const representatives = representativeTrips(stopTimesRows, trips)
    const dated = row => {
      const key = `${row.route_id}${KEY_SEP}${row.direction_id}`
      return { ...row, valid_from: seen.has(key) ? from : "" }
    }
    routeStops.push(...deriveRouteStops(stopTimesRows, trips).map(dated))
    routeShapes.push(...deriveRouteShapes(trips, representatives).map(dated))
    for (const key of representatives.keys()) seen.add(key)
  }
  return { routeStops, routeShapes }
}
