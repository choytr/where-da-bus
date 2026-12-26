import { hawaiiDateTime, hawaiiTimestamp } from "@/lib/hawaiiTime"
import { emptyToNull, toCoords, toFailure } from "./fields"
import type { Arrival, ArrivalBoard, Result } from "./types"

const MALFORMED: Result<never> = { ok: false, failure: { kind: "malformed" } }

export function parseArrivals(
  body: unknown,
  receivedAt: Date,
): Result<ArrivalBoard> {
  if (!isRecord(body)) return MALFORMED

  const error = text(body, "errorMessage")
  if (error !== null) return { ok: false, failure: toFailure(error) }

  const stopCode = text(body, "stop")
  const serverTime = hawaiiTimestamp(text(body, "timestamp") ?? "")
  const rows = body["arrivals"]
  if (stopCode === null || serverTime === null || !Array.isArray(rows)) {
    return MALFORMED
  }

  const arrivals = rows.map(parseArrival).filter(arrival => arrival !== null)
  // An empty board would say that no buses are coming.
  if (rows.length > 0 && arrivals.length === 0) return MALFORMED

  arrivals.sort((a, b) => a.arrivesAt.getTime() - b.arrivesAt.getTime())
  return { ok: true, data: { stopCode, serverTime, receivedAt, arrivals } }
}

function parseArrival(row: unknown): Arrival | null {
  if (!isRecord(row)) return null
  const id = text(row, "id")
  const tripId = text(row, "trip")
  const route = text(row, "route")
  const headsign = text(row, "headsign")
  const direction = text(row, "direction")
  const arrivesAt = hawaiiDateTime(
    text(row, "date") ?? "",
    text(row, "stopTime") ?? "",
  )
  if (
    id === null ||
    tripId === null ||
    route === null ||
    headsign === null ||
    direction === null ||
    arrivesAt === null
  ) {
    return null
  }

  const vehicle = text(row, "vehicle")
  return {
    id,
    tripId,
    route,
    headsign,
    direction,
    arrivesAt,
    // Most arrivals say "2", which means scheduled just like "0" does.
    estimate: text(row, "estimated") === "1" ? "live" : "scheduled",
    vehicle: vehicle === "???" ? null : vehicle,
    shape: emptyToNull(text(row, "shape")),
    position: toCoords(text(row, "latitude"), text(row, "longitude")),
    canceled: text(row, "canceled") === "1",
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
}

function text(row: Record<string, unknown>, key: string): string | null {
  const value = row[key]
  return typeof value === "string" ? value : null
}
