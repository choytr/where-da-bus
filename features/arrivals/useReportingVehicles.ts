import { useCallback, useMemo } from "react"
import type { Arrival, TheBusClient, Vehicle } from "@/data/thebus"
import type { RequestOptions } from "@/data/thebus/client"
import { busFor, reportingVehicles } from "@/data/thebus/fleet"
import { useLiveData } from "@/data/thebus/useLiveData"

const POLL_MS = 120_000

/** Every bus that is reporting its position, or null while that isn't known. */
export function useReportingVehicles(
  client: TheBusClient,
): readonly Vehicle[] | null {
  const load = useCallback(
    (options: RequestOptions) => client.vehicles(options),
    [client],
  )
  const { data: fleet, failure } = useLiveData(load, POLL_MS)
  return useMemo(
    () =>
      fleet === null || failure !== null ? null : reportingVehicles(fleet),
    [fleet, failure],
  )
}

/**
 * Whether the map can show this arrival's bus. An arrival can be live and name
 * a bus that has stopped reporting. Without knowing, assumes that it can.
 */
export function canShowBus(
  arrival: Arrival,
  vehicles: readonly Vehicle[] | null,
): boolean {
  if (arrival.estimate !== "live" || arrival.vehicle === null) return false
  return vehicles === null || busFor(arrival, vehicles) !== null
}
