import type { GtfsQueries } from "@/data/gtfs/queries"
import type {
  RouteDirection,
  RouteSummary,
  Stop,
  StopWithDistance,
} from "@/data/gtfs/types"

/** A stop whose id and code are the same, like most real ones. */
export function aStop(id = "596", changes: Partial<Stop> = {}): Stop {
  return {
    stop_id: id,
    stop_code: id,
    stop_name: `STOP ${id}`,
    lat: 21.31,
    lon: -157.86,
    last_service: "",
    ...changes,
  }
}

export function aNearbyStop(
  id: string,
  meters: number,
  changes: Partial<Stop> = {},
): StopWithDistance {
  return { ...aStop(id, changes), meters }
}

/** A route whose id isn't its number, like most real ones. */
export function aRoute(
  number = "32",
  changes: Partial<RouteSummary> = {},
): RouteSummary {
  return {
    route_id: `id-for-${number}`,
    short_name: number,
    long_name: `ROUTE ${number} LONG NAME`,
    ...changes,
  }
}

/** The one route in the real data without a number. */
export const SKYLINE: RouteSummary = {
  route_id: "skyline",
  short_name: "",
  long_name: "SKYLINE",
}

export function aDirection(
  changes: Partial<RouteDirection> = {},
): RouteDirection {
  return {
    directionId: "0",
    shapeId: null,
    headsigns: [],
    stops: [aStop("1"), aStop("2")],
    ...changes,
  }
}

type FakeQueries = {
  [Name in keyof GtfsQueries]: jest.Mock<
    ReturnType<GtfsQueries[Name]>,
    Parameters<GtfsQueries[Name]>
  >
}

/**
 * What `useGtfsQueries` returns in tests that call
 * `jest.mock("@/data/gtfs/queries")`. Finds nothing, except that every route
 * exists.
 */
export const queries: FakeQueries = {
  nearby: jest.fn(),
  searchByName: jest.fn(),
  searchByCode: jest.fn(),
  searchRoutes: jest.fn(),
  stopsByIds: jest.fn(),
  stopsByCodes: jest.fn(),
  routesForStops: jest.fn(),
  routeById: jest.fn(),
  routeByShortName: jest.fn(),
  routeDirections: jest.fn(),
  shapeById: jest.fn(),
  feedEndDate: jest.fn(),
}

beforeEach(() => {
  queries.nearby.mockReset().mockResolvedValue([])
  queries.searchByName.mockReset().mockResolvedValue([])
  queries.searchByCode.mockReset().mockResolvedValue(null)
  queries.searchRoutes.mockReset().mockResolvedValue([])
  queries.stopsByIds.mockReset().mockResolvedValue([])
  queries.stopsByCodes.mockReset().mockResolvedValue([])
  queries.routesForStops.mockReset().mockResolvedValue(new Map())
  queries.routeById
    .mockReset()
    .mockImplementation(async id => aRoute("32", { route_id: id }))
  queries.routeByShortName
    .mockReset()
    .mockImplementation(async number => aRoute(number))
  queries.routeDirections.mockReset().mockResolvedValue([])
  queries.shapeById.mockReset().mockResolvedValue(null)
  queries.feedEndDate.mockReset().mockResolvedValue(null)
})
