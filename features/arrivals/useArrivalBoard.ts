import { useCallback, useMemo } from "react"
import type { Arrival, ArrivalBoard, TheBusClient } from "@/data/thebus"
import type { RequestOptions } from "@/data/thebus/client"
import { serverNow } from "@/data/thebus/fleet"
import { useLiveData, type LiveData } from "@/data/thebus/useLiveData"
import { useNow } from "@/lib/useNow"
import type { BoardClock } from "./format"

const POLL_MS = 60_000
const TICK_MS = 10_000

export type ArrivalSection = {
  readonly title: string
  readonly data: readonly Arrival[]
}

export type ArrivalBoardView = Omit<LiveData<ArrivalBoard>, "data"> & {
  readonly board: ArrivalBoard | null
  readonly sections: readonly ArrivalSection[]
  readonly clock: BoardClock
  /** The phone's time, for saying how old the board is. */
  readonly phoneNow: Date
}

/** The live arrivals at a stop, kept up to date. */
export function useArrivalBoard(
  stopCode: string,
  client: TheBusClient,
): ArrivalBoardView {
  const load = useCallback(
    (options: RequestOptions) => client.arrivals(stopCode, options),
    [client, stopCode],
  )
  const { data: board, ...state } = useLiveData(load, POLL_MS)
  const phoneNow = useNow(TICK_MS)

  const clock = useMemo(
    () => ({
      now: board === null ? phoneNow : serverNow(board, phoneNow),
      sentAt: board?.serverTime ?? phoneNow,
    }),
    [board, phoneNow],
  )
  const sections = useMemo(
    () => sectionsByDirection(board?.arrivals ?? []),
    [board],
  )

  return { ...state, board, sections, clock, phoneNow }
}

/** Groups arrivals by direction, starting with the soonest bus's direction. */
export function sectionsByDirection(
  arrivals: readonly Arrival[],
): ArrivalSection[] {
  const byDirection = new Map<string, Arrival[]>()
  for (const arrival of arrivals) {
    const group = byDirection.get(arrival.direction)
    if (group === undefined) byDirection.set(arrival.direction, [arrival])
    else group.push(arrival)
  }
  return [...byDirection].map(([direction, data]) => ({
    title: `Buses traveling ${direction.toLowerCase()}`,
    data,
  }))
}
