import { hawaiiTimestamp } from "@/lib/hawaiiTime"
import { emptyToNull, toCoords, toFailure } from "./fields"
import type { Fleet, Result, Vehicle } from "./types"

// The feed also has a <driver> element, which is an employee number. Never
// read it: it must not be shown, logged or stored.

const MALFORMED: Result<never> = { ok: false, failure: { kind: "malformed" } }

/** Reads the fleet, which is flat XML: a list of vehicles with text fields. */
export function parseVehicles(xml: string, receivedAt: Date): Result<Fleet> {
  const error = /<errorMessage\s*>([^<]*)</.exec(xml)?.[1]
  if (error !== undefined) {
    return { ok: false, failure: toFailure(decode(error)) }
  }

  const timestamp = /<timestamp\s*>([^<]*)</.exec(xml)?.[1] ?? ""
  const serverTime = hawaiiTimestamp(decode(timestamp))
  if (!/<vehicles\s*>/.test(xml) || serverTime === null) return MALFORMED

  const rows = [...xml.matchAll(/<vehicle\s*>([\s\S]*?)<\/vehicle\s*>/g)]
  const vehicles = rows
    .map(([row]) => parseVehicle(fieldsOf(row)))
    .filter(vehicle => vehicle !== null)
  // An empty fleet would say that no buses are running.
  if (rows.length > 0 && vehicles.length === 0) return MALFORMED

  return { ok: true, data: { serverTime, receivedAt, vehicles } }
}

function parseVehicle(fields: Map<string, string>): Vehicle | null {
  const text = (name: string) => emptyToNull(fields.get(name))

  const number = text("number")
  const position = toCoords(text("latitude"), text("longitude"))
  const lastMessage = hawaiiTimestamp(text("last_message") ?? "")
  if (number === null || position === null || lastMessage === null) return null

  const tripId = text("trip")
  const route = text("route_short_name")
  const adherence = Number(text("adherence") ?? NaN)
  return {
    number,
    // Both of these really arrive as words when there is no value.
    tripId: tripId === "null_trip" ? null : tripId,
    route: route?.toLowerCase() === "null" ? null : route,
    position,
    headsign: text("headsign"),
    adherence: Number.isFinite(adherence) ? adherence : null,
    lastMessage,
  }
}

/** The text of every element that has no elements inside it. */
function fieldsOf(xml: string): Map<string, string> {
  const fields = new Map<string, string>()
  for (const [, name = "", value = ""] of xml.matchAll(
    /<([a-z_]+)\s*>([^<]*)<\/\1\s*>/gi,
  )) {
    fields.set(name, decode(value))
  }
  return fields
}

const ENTITIES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
}

/** Turns XML escapes like `&amp;` and `&#39;` back into characters. */
function decode(text: string): string {
  return text
    .replace(
      /&(?:#x([\da-f]+)|#(\d+)|(\w+));/gi,
      (escape, hex?: string, decimal?: string, name?: string) => {
        if (name !== undefined) return ENTITIES[name] ?? escape
        const code =
          hex === undefined ? Number(decimal) : Number.parseInt(hex, 16)
        return code <= 0x10ffff ? String.fromCodePoint(code) : escape
      },
    )
    .trim()
}
