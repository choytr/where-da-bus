import {
  render,
  screen,
  waitFor,
  fireEvent,
  act,
} from "@testing-library/react-native"
import { SafeAreaProvider, type Metrics } from "react-native-safe-area-context"
import { StopsScreen } from "../StopsScreen"
import type { RouteSummary, Stop } from "../../../data/gtfs/types"
import type { FavoritesRead } from "../../../data/storage/favorites"
import { TestTheme } from "../../../lib/testing/theme"

/**
 * The GTFS query layer is native, so it is doubled. Everything else — which
 * notice a given state produces, whether favorites or results are on screen —
 * runs through the real component and is asserted on rendered text, because
 * what this screen is *for* is what a rider sees.
 *
 * There is no location double here, and that is the point of the split: this
 * screen no longer asks where you are. Proximity belongs to the map tab.
 *
 * Names are `mock`-prefixed because babel-plugin-jest-hoist lifts jest.mock()
 * above the imports and rejects factories closing over anything else.
 */
const mockQueries = {
  nearby: jest.fn(async (): Promise<Stop[]> => []),
  searchByName: jest.fn(async (_query: string): Promise<Stop[]> => []),
  searchByCode: jest.fn(async (_code: string): Promise<Stop | null> => null),
  searchRoutes: jest.fn(async (_query: string): Promise<RouteSummary[]> => []),
  routesForStops: jest.fn(
    async (_stopIds: string[]): Promise<Map<string, RouteSummary[]>> =>
      new Map(),
  ),
  stopsByIds: jest.fn(async (_stopIds: string[]): Promise<Stop[]> => []),
  feedEndDate: jest.fn(async (): Promise<string | null> => null),
}

jest.mock("../../../data/gtfs/db", () => ({
  useStopQueries: () => mockQueries,
}))

/**
 * The router, so a route result can be shown to navigate by `route_id` — the
 * one place the id belongs. Nothing else in this suite navigates.
 */
const mockPush = jest.fn()

jest.mock("expo-router", () => ({
  router: { push: (href: string) => mockPush(href) },
}))

/**
 * `readFavorites` delegates to `loadFavorites` by default so the dozen tests
 * that only care *which* favorites exist keep saying so in one line. A test
 * about storage being unreadable overrides `readFavorites` directly — that is
 * the state the lenient reader cannot express, which is why the screen uses
 * the other one.
 */
const mockFavorites = {
  loadFavorites: jest.fn(async (): Promise<string[]> => []),
  readFavorites: jest.fn(async (): Promise<FavoritesRead> => ({
    available: true,
    ids: [],
  })),
  addFavorite: jest.fn(async (stopId: string): Promise<string[]> => [stopId]),
  removeFavorite: jest.fn(async (_stopId: string): Promise<string[]> => []),
  isFavorite: (ids: string[], id: string) => ids.includes(id),
}

jest.mock("../../../data/storage/favorites", () => ({
  loadFavorites: () => mockFavorites.loadFavorites(),
  readFavorites: () => mockFavorites.readFavorites(),
  addFavorite: (stopId: string) => mockFavorites.addFavorite(stopId),
  removeFavorite: (stopId: string) => mockFavorites.removeFavorite(stopId),
  isFavorite: (ids: string[], id: string) => mockFavorites.isFavorite(ids, id),
}))

/**
 * Written out, never derived from the clock. The bundled feed really does
 * expire, so a test computing "yesterday" would keep passing while asserting a
 * different thing every day. Boundary behaviour is proved against an injected
 * clock in data/gtfs/__tests__/feedValidity.test.ts.
 */
const LONG_EXPIRED_FEED = "20200101"
const FEED_VALID_FOR_DECADES = "20991231"

const stopA: Stop = {
  stop_id: "5",
  stop_code: "5",
  stop_name: "LAGOON DR + IOLANA PL",
  lat: 21.321687,
  lon: -157.907687,
}
const stopB: Stop = {
  stop_id: "6",
  stop_code: "6",
  stop_name: "LAGOON DR + KAPALULU PL",
  lat: 21.319702,
  lon: -157.910531,
}

const IPHONE_METRICS: Metrics = {
  frame: { x: 0, y: 0, width: 393, height: 852 },
  insets: { top: 59, left: 0, right: 0, bottom: 34 },
}

function renderScreen() {
  return render(
    <SafeAreaProvider initialMetrics={IPHONE_METRICS}>
      <TestTheme>
        <StopsScreen />
      </TestTheme>
    </SafeAreaProvider>,
  )
}

/** The search field debounces by 175 ms before it asks the database anything. */
async function typeSearch(text: string) {
  await fireEvent.changeText(
    screen.getByLabelText("Find a stop by number or name"),
    text,
  )
  await act(async () => {
    jest.advanceTimersByTime(200)
  })
}

describe("StopsScreen", () => {
  beforeEach(() => {
    // Call history leaks between tests otherwise, and the numeric-query test
    // asserts on what was *not* called.
    jest.clearAllMocks()
    jest.useFakeTimers()
    mockQueries.searchByName.mockResolvedValue([])
    mockQueries.searchByCode.mockResolvedValue(null)
    mockQueries.searchRoutes.mockResolvedValue([])
    mockQueries.stopsByIds.mockResolvedValue([])
    mockQueries.routesForStops.mockResolvedValue(new Map())
    mockQueries.feedEndDate.mockResolvedValue(FEED_VALID_FOR_DECADES)
    mockFavorites.loadFavorites.mockResolvedValue([])
    // `clearAllMocks` clears call records, not implementations, so the default
    // has to be re-established rather than merely declared above.
    mockFavorites.readFavorites.mockImplementation(async () => ({
      available: true,
      ids: await mockFavorites.loadFavorites(),
    }))
  })

  afterEach(() => {
    jest.useRealTimers()
  })

  it("lists saved favorites when the search field is empty", async () => {
    mockFavorites.loadFavorites.mockResolvedValue(["5", "6"])
    mockQueries.stopsByIds.mockResolvedValue([stopA, stopB])

    await renderScreen()

    await waitFor(() => {
      screen.getByText("LAGOON DR + IOLANA PL")
    })
    screen.getByText("LAGOON DR + KAPALULU PL")
  })

  it("keeps favorites in the order they were saved, not the order the database returned", async () => {
    mockFavorites.loadFavorites.mockResolvedValue(["6", "5"])
    mockQueries.stopsByIds.mockResolvedValue([stopA, stopB])

    await renderScreen()

    await waitFor(() => {
      screen.getByText("LAGOON DR + KAPALULU PL")
    })
    const names = screen
      .getAllByText(/^LAGOON DR/)
      .map(node => node.props.children)
    expect(names).toEqual(["LAGOON DR + KAPALULU PL", "LAGOON DR + IOLANA PL"])
  })

  it("shows an empty state rather than a blank screen with no favorites and no query", async () => {
    await renderScreen()

    await waitFor(() => {
      screen.getByText("No saved stops yet")
    })
    screen.getByText(/tap its star to keep it here/)
  })

  it("replaces favorites with results once a query is typed", async () => {
    mockFavorites.loadFavorites.mockResolvedValue(["5"])
    mockQueries.stopsByIds.mockResolvedValue([stopA])
    mockQueries.searchByName.mockResolvedValue([stopB])

    await renderScreen()
    await waitFor(() => {
      screen.getByText("LAGOON DR + IOLANA PL")
    })

    await typeSearch("kapalulu")

    await waitFor(() => {
      screen.getByText("LAGOON DR + KAPALULU PL")
    })
    expect(screen.queryByText("LAGOON DR + IOLANA PL")).toBeNull()
  })

  /**
   * **This replaced "looks a purely numeric query up by stop code, not by
   * name" in Increment 7**, and the old rule was losing real matches.
   *
   * 431 of the feed's 3,830 stop names contain a digit — `LILIHA ST + 1657`,
   * `18TH AVE + KILAUEA AVE`, `MONSARRAT AVE + 3251`. Short-circuiting a
   * numeric query to the exact code lookup meant none of them could ever be
   * found by the number in their name. Numeric input is not evidence of a
   * code, which is the same finding that rules out a query classifier
   * entirely — see `useSearch`.
   */
  it("looks a numeric query up by code and by name, leading with the code", async () => {
    mockQueries.searchByCode.mockResolvedValue(stopA)
    mockQueries.searchByName.mockResolvedValue([stopB])

    await renderScreen()
    await typeSearch("596")

    await waitFor(() => {
      expect(mockQueries.searchByCode).toHaveBeenCalledWith("596")
    })
    expect(mockQueries.searchByName).toHaveBeenCalledWith("596")
    await waitFor(() => {
      screen.getByText("LAGOON DR + IOLANA PL")
    })
    screen.getByText("LAGOON DR + KAPALULU PL")
  })

  it("says nothing matched rather than falling back to the empty state", async () => {
    await renderScreen()
    await typeSearch("zzzzz")

    await waitFor(() => {
      screen.getByText("No stops match that.")
    })
    // The favorites empty state would be a different claim entirely.
    expect(screen.queryByText("No saved stops yet")).toBeNull()
  })

  it("restores favorites when the query is cleared", async () => {
    mockFavorites.loadFavorites.mockResolvedValue(["5"])
    mockQueries.stopsByIds.mockResolvedValue([stopA])
    mockQueries.searchByName.mockResolvedValue([stopB])

    await renderScreen()
    await typeSearch("kapalulu")
    await waitFor(() => {
      screen.getByText("LAGOON DR + KAPALULU PL")
    })

    await typeSearch("")

    await waitFor(() => {
      screen.getByText("LAGOON DR + IOLANA PL")
    })
  })

  it("reports a failed lookup as a failure, not as an empty result", async () => {
    mockQueries.searchByName.mockRejectedValue(new Error("disk"))

    await renderScreen()
    await typeSearch("lagoon")

    await waitFor(() => {
      screen.getByText(
        "Something went wrong reading the stop list on this device.",
      )
    })
    expect(screen.queryByText("No stops match that.")).toBeNull()
  })

  it("says so when the bundled feed has expired", async () => {
    mockQueries.feedEndDate.mockResolvedValue(LONG_EXPIRED_FEED)

    await renderScreen()

    await waitFor(() => {
      screen.getByText(/published for service through 1 January 2020/i)
    })
  })

  it("says nothing about the feed while it is still current", async () => {
    await renderScreen()

    await waitFor(() => {
      screen.getByText("No saved stops yet")
    })
    expect(screen.queryByText(/published for service through/i)).toBeNull()
  })

  /**
   * The legend is required by the terms wherever the Data is presented, so it
   * is pinned here. The non-affiliation disclaimer is **ours**, not theirs —
   * verified 2026-08-08 against the full Terms of Use — so where it goes is our
   * choice, and Truman's is that it belongs in Settings' About and nowhere
   * else. Repeating it at the foot of every list bought nothing and crowded the
   * last row.
   */
  it("carries the required attribution, and not the disclaimer", async () => {
    await renderScreen()

    screen.getByText(
      "Route and arrival data provided by permission of Oahu Transit Services, Inc",
    )
    expect(screen.queryByText(/unofficial app/i)).toBeNull()
  })

  it("pins a matching favorite above the rest of the results", async () => {
    mockFavorites.loadFavorites.mockResolvedValue(["6"])
    mockQueries.stopsByIds.mockResolvedValue([stopB])
    // The database returns the favorite last; it must still come out first.
    mockQueries.searchByName.mockResolvedValue([stopA, stopB])

    await renderScreen()
    await typeSearch("lagoon")

    await waitFor(() => {
      screen.getByText("LAGOON DR + IOLANA PL")
    })
    const names = screen
      .getAllByText(/^LAGOON DR/)
      .map(node => node.props.children)
    expect(names).toEqual(["LAGOON DR + KAPALULU PL", "LAGOON DR + IOLANA PL"])
  })

  it("shows a matching favorite the search itself missed", async () => {
    // Past searchByName's result limit, or matched by a code prefix that the
    // exact-code lookup cannot return. Either way the rider starred it, so it
    // has to be findable.
    mockFavorites.loadFavorites.mockResolvedValue(["6"])
    mockQueries.stopsByIds.mockResolvedValue([stopB])
    mockQueries.searchByName.mockResolvedValue([])

    await renderScreen()
    await typeSearch("kapalulu")

    await waitFor(() => {
      screen.getByText("LAGOON DR + KAPALULU PL")
    })
    // A pinned favorite is a match, so the empty notice must not appear.
    expect(screen.queryByText("No stops match that.")).toBeNull()
  })

  it("lists a favorite that is also a result exactly once", async () => {
    mockFavorites.loadFavorites.mockResolvedValue(["6"])
    mockQueries.stopsByIds.mockResolvedValue([stopB])
    mockQueries.searchByName.mockResolvedValue([stopB])

    await renderScreen()
    await typeSearch("kapalulu")

    await waitFor(() => {
      screen.getByText("LAGOON DR + KAPALULU PL")
    })
    expect(screen.getAllByText("LAGOON DR + KAPALULU PL")).toHaveLength(1)
  })

  it("pins a favorite whose code starts with a numeric query", async () => {
    // searchByCode is an exact lookup and returns nothing for a prefix, so
    // without the local match this favorite would be unreachable by number.
    mockFavorites.loadFavorites.mockResolvedValue(["6"])
    mockQueries.stopsByIds.mockResolvedValue([{ ...stopB, stop_code: "6123" }])
    mockQueries.searchByCode.mockResolvedValue(null)

    await renderScreen()
    await typeSearch("61")

    await waitFor(() => {
      screen.getByText("LAGOON DR + KAPALULU PL")
    })
  })

  it("does not pin a favorite that has nothing to do with the query", async () => {
    mockFavorites.loadFavorites.mockResolvedValue(["6"])
    mockQueries.stopsByIds.mockResolvedValue([stopB])
    mockQueries.searchByName.mockResolvedValue([stopA])

    await renderScreen()
    await typeSearch("iolana")

    await waitFor(() => {
      screen.getByText("LAGOON DR + IOLANA PL")
    })
    expect(screen.queryByText("LAGOON DR + KAPALULU PL")).toBeNull()
  })

  /**
   * The notice used to be one sticky slot that was never reset. Favorites come
   * from AsyncStorage and *can* fail transiently, so one bad write pinned a
   * notice for the rest of the session; and a database problem arriving later
   * overwrote it rather than queueing, so recovering from the database problem
   * left the screen claiming everything was fine while favorites were still
   * broken.
   *
   * Each source now owns its own state. Only one line is ever on screen —
   * the stop list is what the app is for and outranks a star — but the one not
   * shown is displaced, not discarded.
   */
  describe("problem notices", () => {
    const DATABASE_PROBLEM =
      "Something went wrong reading the stop list on this device."
    const FAVORITES_PROBLEM =
      "Something went wrong reading your saved favorites."

    it("clears the favorites notice once a favorites write succeeds", async () => {
      mockFavorites.loadFavorites.mockResolvedValue(["6"])
      mockQueries.stopsByIds.mockResolvedValue([stopB])
      // Once: the second press falls back to the working implementation, which
      // is the transient failure this notice was outliving.
      mockFavorites.removeFavorite.mockRejectedValueOnce(
        new Error("storage unavailable"),
      )

      await renderScreen()
      await waitFor(() => screen.getByText("LAGOON DR + KAPALULU PL"))

      const star = () =>
        screen.getByLabelText("Remove LAGOON DR + KAPALULU PL from favorites")
      await fireEvent.press(star())
      await waitFor(() => screen.getByText(FAVORITES_PROBLEM))

      await fireEvent.press(star())
      await waitFor(() => {
        expect(screen.queryByText(FAVORITES_PROBLEM)).toBeNull()
      })
    })

    it("a database problem does not erase a favorites problem", async () => {
      mockFavorites.readFavorites.mockResolvedValue({ available: false })

      await renderScreen()
      await waitFor(() => screen.getByText(FAVORITES_PROBLEM))

      mockQueries.searchByName.mockRejectedValue(
        new Error("database is locked"),
      )
      await typeSearch("lagoon")
      await waitFor(() => screen.getByText(DATABASE_PROBLEM))
      // Displaced by the more severe one, which is the point of ranking them.
      expect(screen.queryByText(FAVORITES_PROBLEM)).toBeNull()

      // The database recovers. Favorites did not, and the screen must not have
      // forgotten that while the louder problem was on top of it.
      mockQueries.searchByName.mockResolvedValue([stopA])
      await typeSearch("iolana")
      await waitFor(() => screen.getByText(FAVORITES_PROBLEM))
    })

    it("no notice renders when both recover", async () => {
      mockFavorites.readFavorites.mockResolvedValue({ available: false })
      mockQueries.searchByName.mockRejectedValue(
        new Error("database is locked"),
      )

      await renderScreen()
      await typeSearch("lagoon")
      await waitFor(() => screen.getByText(DATABASE_PROBLEM))

      mockQueries.searchByName.mockResolvedValue([stopA])
      mockQueries.stopsByIds.mockResolvedValue([stopA])
      await typeSearch("iolana")
      await waitFor(() => screen.getByText("LAGOON DR + IOLANA PL"))

      // Favorites recover through a write, which is the only thing that asks
      // storage again after the read at mount.
      await fireEvent.press(
        screen.getByLabelText("Add LAGOON DR + IOLANA PL to favorites"),
      )

      await waitFor(() => {
        expect(screen.queryByText(DATABASE_PROBLEM)).toBeNull()
        expect(screen.queryByText(FAVORITES_PROBLEM)).toBeNull()
      })
    })
  })

  /**
   * The chips exist because inference is impossible: 73 route numbers are also
   * valid stop codes, so "40" is Route 40 *and* stop 40 and no classifier can
   * choose between them. There is no Address chip here — this screen cannot
   * geocode; that belongs to the map.
   */
  describe("the Routes filter", () => {
    const route = (id: string, short: string, long: string): RouteSummary => ({
      route_id: id,
      short_name: short,
      long_name: long,
    })

    const chooseRoutes = () =>
      fireEvent.press(screen.getByLabelText("Search by routes"))

    async function typeRouteSearch(text: string) {
      await fireEvent.changeText(
        screen.getByLabelText("Find a route by number or name"),
        text,
      )
      await act(async () => {
        jest.advanceTimersByTime(200)
      })
    }

    it("defaults to searching stops", async () => {
      mockQueries.searchByName.mockResolvedValue([stopA])

      await renderScreen()
      await typeSearch("lagoon")

      await waitFor(() => {
        screen.getByText("LAGOON DR + IOLANA PL")
      })
      expect(screen.queryByLabelText("Search by address")).toBeNull()
    })

    it("finds a route once the Routes filter is chosen", async () => {
      mockQueries.searchRoutes.mockResolvedValue([
        route("26", "40", "Honolulu-Makaha"),
      ])

      await renderScreen()
      await chooseRoutes()
      await typeRouteSearch("40")

      await waitFor(() => {
        screen.getByText("Honolulu-Makaha")
      })
      // The number on the bus, never the feed's id — route 40's id is 26.
      screen.getByText("40")
      expect(screen.queryByText("26")).toBeNull()
    })

    it("opens the route screen from a route result", async () => {
      mockQueries.searchRoutes.mockResolvedValue([
        route("26", "40", "Honolulu-Makaha"),
      ])

      await renderScreen()
      await chooseRoutes()
      await typeRouteSearch("40")
      await waitFor(() => {
        screen.getByLabelText("Route 40")
      })

      await fireEvent.press(screen.getByLabelText("Route 40"))

      // Navigation goes by `route_id`, which is the one place it belongs.
      expect(mockPush).toHaveBeenCalledWith("/route/26")
    })

    it("offers the Routes filter when a stop search finds only routes", async () => {
      // Picking the wrong chip has to be one tap from right, or a filter is a
      // dead end.
      mockQueries.searchRoutes.mockResolvedValue([
        route("26", "40", "Honolulu-Makaha"),
      ])

      await renderScreen()
      await typeSearch("40")

      await waitFor(() => {
        screen.getByText("1 route matches — switch to Routes")
      })

      await fireEvent.press(
        screen.getByLabelText("1 route matches — switch to Routes"),
      )

      await waitFor(() => {
        screen.getByText("Honolulu-Makaha")
      })
    })

    it("says what it is waiting for rather than showing a blank list", async () => {
      await renderScreen()
      await chooseRoutes()

      screen.getByText("Search for a route by number or name.")
      // Favorites are stops; pinning them under a Routes chip would answer a
      // question nobody asked.
      expect(screen.queryByText("No saved stops yet")).toBeNull()
    })
  })

  it("never asks for location", async () => {
    // The whole reason the nearby list moved to the map tab: this screen works
    // identically with location switched off, and must not prompt for it.
    await renderScreen()
    expect(mockQueries.nearby).not.toHaveBeenCalled()
  })
})
