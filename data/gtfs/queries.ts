import { useMemo } from "react"
import { useSQLiteContext, type SQLiteDatabase } from "expo-sqlite"
import { boundingBox, metersBetween, type Coords } from "@/lib/distance"
import { hawaiiDay } from "@/lib/hawaiiTime"
import { decodePolyline } from "./polyline"
import {
  isDirectionHeadsign,
  isFeedEndDate,
  isRoute,
  isRouteForStop,
  isRouteShape,
  isRouteStop,
  isShape,
  isStop,
} from "./rows"
import { matchesWords, toFtsQuery, toLikeQuery } from "./searchTerms"
import {
  DIRECTION_HEADSIGNS,
  FEED_END_DATE,
  NEARBY_IN_BOX,
  ROUTE_BY_ID,
  ROUTE_BY_SHORT_NAME,
  ROUTE_SHAPES,
  ROUTE_STOPS,
  SEARCH_BY_CODE,
  SEARCH_BY_NAME,
  SEARCH_ROUTES,
  SHAPE_BY_ID,
  STOPS_WITH_APOSTROPHE,
  routesForStopsSql,
  stopsByCodesSql,
  stopsByIdsSql,
} from "./sql"
import type {
  RouteDirection,
  RouteSummary,
  Stop,
  StopWithDistance,
} from "./types"

export const NEARBY_RADIUS_METERS = 1500
const NEARBY_LIMIT = 25
const SEARCH_LIMIT = 30

/** The bundled stop and route data. Its functions never change between renders. */
export function useGtfsQueries(): GtfsQueries {
  const db = useSQLiteContext()
  return useMemo(() => createGtfsQueries(db), [db])
}

export type GtfsQueries = ReturnType<typeof createGtfsQueries>

export function createGtfsQueries(
  db: Pick<SQLiteDatabase, "getAllAsync" | "getFirstAsync">,
) {
  return {
    /** The closest stops within `NEARBY_RADIUS_METERS`, nearest first. */
    nearby: async (center: Coords): Promise<StopWithDistance[]> => {
      const box = boundingBox(center, NEARBY_RADIUS_METERS)
      const rows = await db.getAllAsync(
        NEARBY_IN_BOX,
        box.minLat,
        box.maxLat,
        box.minLon,
        box.maxLon,
      )
      return rows
        .filter(isStop)
        .map(stop => ({ ...stop, meters: metersBetween(center, stop) }))
        .filter(stop => stop.meters <= NEARBY_RADIUS_METERS)
        .sort((a, b) => a.meters - b.meters)
        .slice(0, NEARBY_LIMIT)
    },

    searchByName: async (query: string): Promise<Stop[]> => {
      const fts = toFtsQuery(query)
      if (fts === null) return []
      const [indexed, withApostrophe] = await Promise.all([
        db.getAllAsync(SEARCH_BY_NAME, fts.match, SEARCH_LIMIT),
        db.getAllAsync(STOPS_WITH_APOSTROPHE),
      ])
      const found = indexed.filter(isStop)
      const foundIds = new Set(found.map(stop => stop.stop_id))
      const others = withApostrophe
        .filter(isStop)
        .filter(stop => !foundIds.has(stop.stop_id))
        .filter(stop => matchesWords(stop.stop_name, query))
      return [...found, ...others].slice(0, SEARCH_LIMIT)
    },

    searchByCode: async (code: string): Promise<Stop | null> => {
      const row = await db.getFirstAsync(SEARCH_BY_CODE, code.trim())
      return isStop(row) ? row : null
    },

    searchRoutes: async (query: string): Promise<RouteSummary[]> => {
      const like = toLikeQuery(query)
      if (like === null) return []
      const rows = await db.getAllAsync(
        SEARCH_ROUTES,
        like.anywhere,
        like.anywhere,
        like.exact,
        like.prefix,
        SEARCH_LIMIT,
      )
      return rows.filter(isRoute)
    },

    /** Leaves out ids that no longer exist, and keeps no particular order. */
    stopsByIds: async (stopIds: readonly string[]): Promise<Stop[]> => {
      if (stopIds.length === 0) return []
      const rows = await db.getAllAsync(
        stopsByIdsSql(stopIds.length),
        ...stopIds,
      )
      return rows.filter(isStop)
    },

    /** The same for stop codes, which stay the same after an update. */
    stopsByCodes: async (codes: readonly string[]): Promise<Stop[]> => {
      if (codes.length === 0) return []
      const rows = await db.getAllAsync(stopsByCodesSql(codes.length), ...codes)
      return rows.filter(isStop)
    },

    /** The routes at each stop, by stop id. */
    routesForStops: async (
      stopIds: readonly string[],
    ): Promise<Map<string, RouteSummary[]>> => {
      const routes = new Map<string, RouteSummary[]>(
        stopIds.map(id => [id, []]),
      )
      if (stopIds.length === 0) return routes

      const rows = await db.getAllAsync(
        routesForStopsSql(stopIds.length),
        ...stopIds,
      )
      for (const { stop_id, ...route } of rows.filter(isRouteForStop)) {
        routes.get(stop_id)?.push(route)
      }
      return routes
    },

    routeById: async (routeId: string): Promise<RouteSummary | null> => {
      const row = await db.getFirstAsync(ROUTE_BY_ID, routeId)
      return isRoute(row) ? row : null
    },

    routeByShortName: async (
      shortName: string,
    ): Promise<RouteSummary | null> => {
      const row = await db.getFirstAsync(ROUTE_BY_SHORT_NAME, shortName.trim())
      return isRoute(row) ? row : null
    },

    /** As of today. Usually two directions, but some routes only have one. */
    routeDirections: async (routeId: string): Promise<RouteDirection[]> => {
      const today = hawaiiDay(new Date())
      const [stopRows, shapeRows, headsignRows] = await Promise.all([
        db.getAllAsync(ROUTE_STOPS, routeId, today),
        db.getAllAsync(ROUTE_SHAPES, routeId, today),
        db.getAllAsync(DIRECTION_HEADSIGNS, routeId),
      ])

      const directions = new Map<string, RouteDirection>()
      for (const row of stopRows.filter(isRouteStop)) {
        const { direction_id: directionId, seq: _, ...stop } = row
        const direction = directions.get(directionId) ?? {
          directionId,
          shapeId: null,
          headsigns: [],
          stops: [],
        }
        direction.stops.push(stop)
        directions.set(directionId, direction)
      }
      for (const row of shapeRows.filter(isRouteShape)) {
        const direction = directions.get(row.direction_id)
        if (direction !== undefined) direction.shapeId = row.shape_id
      }
      for (const row of headsignRows.filter(isDirectionHeadsign)) {
        directions.get(row.direction_id)?.headsigns.push(row.headsign)
      }
      return [...directions.values()]
    },

    shapeById: async (shapeId: string): Promise<Coords[] | null> => {
      const row = await db.getFirstAsync(SHAPE_BY_ID, shapeId)
      return isShape(row) ? decodePolyline(row.polyline) : null
    },

    /** The feed's last valid day, as YYYYMMDD. Read it with `feedValidity`. */
    feedEndDate: async (): Promise<string | null> => {
      const row = await db.getFirstAsync(FEED_END_DATE)
      return isFeedEndDate(row) ? row.feed_end_date : null
    },
  }
}
