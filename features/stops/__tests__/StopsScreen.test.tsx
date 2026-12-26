import { act, cleanup, fireEvent, screen } from "@testing-library/react-native"
import AsyncStorage from "@react-native-async-storage/async-storage"
import * as Location from "expo-location"
import { router } from "expo-router"
import type { Stop } from "@/data/gtfs/types"
import { NOTICES, StopsScreen } from "@/features/stops/StopsScreen"
import { ATTRIBUTION, DISCLAIMER } from "@/lib/legal"
import { aRoute, aStop, queries } from "@/testing/gtfs"
import { renderScreen } from "@/testing/screen"

jest.mock("@/data/gtfs/queries")
jest.mock("expo-location")

const iolana = aStop("5", { stop_name: "LAGOON DR + IOLANA PL" })
const kapalulu = aStop("6", {
  stop_code: "6123",
  stop_name: "LAGOON DR + KAPALULU PL",
})

const show = () => renderScreen(<StopsScreen />)

async function showWithStarred(...stops: Stop[]) {
  const codes = stops.map(stop => stop.stop_code)
  await AsyncStorage.setItem("favorites.v1", JSON.stringify(codes))
  queries.stopsByCodes.mockImplementation(async wanted =>
    [iolana, kapalulu].filter(stop => wanted.includes(stop.stop_code)),
  )
  await show()
}

const type = async (text: string) => {
  await fireEvent.changeText(screen.getByLabelText(/^Find a/), text)
  await act(async () => {
    jest.advanceTimersByTime(175)
  })
}

const names = () =>
  screen.queryAllByText(/^LAGOON DR/).map(name => name.props.children)

beforeEach(async () => {
  jest.clearAllMocks()
  jest.useFakeTimers()
  await AsyncStorage.clear()
})

afterEach(async () => {
  await cleanup()
  jest.useRealTimers()
})

it("carries the attribution, without the disclaimer", async () => {
  await show()
  screen.getByText(ATTRIBUTION)
  expect(screen.queryByText(DISCLAIMER)).toBeNull()
})

it("never asks for the location", async () => {
  await show()
  await type("lagoon")
  expect(Location.getForegroundPermissionsAsync).not.toHaveBeenCalled()
  expect(Location.requestForegroundPermissionsAsync).not.toHaveBeenCalled()
})

describe("with nothing typed", () => {
  it("lists the starred stops in the order they were starred", async () => {
    queries.routesForStops.mockResolvedValue(new Map([["5", [aRoute("32")]]]))
    await showWithStarred(kapalulu, iolana)
    expect(names()).toEqual([kapalulu.stop_name, iolana.stop_name])

    await fireEvent.press(screen.getByText(iolana.stop_name))
    expect(router.push).toHaveBeenCalledWith("/stop/5")
    await fireEvent.press(screen.getByLabelText("Route 32"))
    expect(router.push).toHaveBeenCalledWith("/route/id-for-32")
  })

  it("explains stars if there are none", async () => {
    await show()
    screen.getByText(NOTICES.noFavorites)
  })

  it("doesn't call it empty while the stops are loading", async () => {
    queries.stopsByCodes.mockReturnValue(new Promise(() => {}))
    await AsyncStorage.setItem("favorites.v1", '["5"]')
    await show()
    expect(screen.queryByText(NOTICES.noFavorites)).toBeNull()
  })

  it("doesn't call it empty if the list can't be read", async () => {
    jest
      .mocked(AsyncStorage.getItem)
      .mockRejectedValueOnce(new Error("storage unavailable"))
    await show()
    screen.getByText(NOTICES.favoritesFailed)
    expect(screen.queryByText(NOTICES.noFavorites)).toBeNull()

    // Any later star reads the list again.
    queries.searchByName.mockResolvedValue([iolana])
    await type("iolana")
    await fireEvent.press(screen.getByLabelText(/^Add .* to favorites/))
    expect(screen.queryByText(NOTICES.favoritesFailed)).toBeNull()
  })

  it("says so if the stops can't be read", async () => {
    queries.stopsByCodes.mockRejectedValue(new Error("database is locked"))
    await AsyncStorage.setItem("favorites.v1", '["5"]')
    await show()
    screen.getByText(NOTICES.databaseFailed)
    expect(screen.queryByText(NOTICES.noFavorites)).toBeNull()
  })

  it("removes a stop as soon as its star is gone", async () => {
    await showWithStarred(iolana, kapalulu)
    queries.stopsByCodes.mockReturnValue(new Promise(() => {}))
    await fireEvent.press(
      screen.getByLabelText(`Remove ${iolana.stop_name} from favorites`),
    )
    expect(names()).toEqual([kapalulu.stop_name])
  })
})

describe("a search", () => {
  it("replaces the starred stops, and brings them back when cleared", async () => {
    queries.searchByName.mockResolvedValue([kapalulu])
    await showWithStarred(iolana)
    await type("kapalulu")
    expect(names()).toEqual([kapalulu.stop_name])
    await type("")
    expect(names()).toEqual([iolana.stop_name])
  })

  it("lists starred stops that match first, once", async () => {
    queries.searchByName.mockResolvedValue([iolana, kapalulu])
    await showWithStarred(kapalulu)
    await type("lagoon")
    expect(names()).toEqual([kapalulu.stop_name, iolana.stop_name])
  })

  it.each(["612", "Lāgoon"])(
    "finds starred stops by %s, even if the search doesn't",
    async text => {
      await showWithStarred(kapalulu)
      await type(text)
      expect(names()).toEqual([kapalulu.stop_name])
      expect(screen.queryByText("No stops match that.")).toBeNull()
    },
  )

  it("says that nothing matched", async () => {
    await show()
    await type("zzzzz")
    screen.getByText("No stops match that.")
    expect(screen.queryByText(NOTICES.noFavorites)).toBeNull()
  })

  it("doesn't say so between two searches", async () => {
    await show()
    await type("zzzzz")
    await fireEvent.changeText(screen.getByLabelText(/^Find a/), "lagoon")
    expect(screen.queryByText("No stops match that.")).toBeNull()
  })

  it("says that it failed", async () => {
    queries.searchByName.mockRejectedValue(new Error("database is locked"))
    await show()
    await type("lagoon")
    screen.getByText("Could not search the stop list on this device.")
  })
})

describe("routes", () => {
  it("are found with their own filter", async () => {
    queries.searchRoutes.mockResolvedValue([aRoute("40")])
    await showWithStarred(iolana)
    await fireEvent.press(screen.getByLabelText("Search by routes"))
    screen.getByText(NOTICES.routesHint)
    expect(names()).toEqual([])

    await type("40")
    await fireEvent.press(screen.getByText("40"))
    expect(router.push).toHaveBeenCalledWith("/route/id-for-40")
  })

  it("are suggested if only they match", async () => {
    queries.searchRoutes.mockResolvedValue([aRoute("40")])
    await show()
    await type("40")
    await fireEvent.press(screen.getByText(/switch to Routes/))
    screen.getByText("ROUTE 40 LONG NAME")
  })
})

describe("the age of the stop data", () => {
  it("is mentioned once it has expired", async () => {
    queries.feedEndDate.mockResolvedValue("20200101")
    await show()
    screen.getByText(/published for service through 1 January 2020/)
  })

  it("isn't mentioned before that, or if it can't be read", async () => {
    queries.feedEndDate.mockResolvedValue("20991231")
    await show()
    expect(screen.queryByText(/published for service/)).toBeNull()

    queries.feedEndDate.mockRejectedValue(new Error("database is locked"))
    await show()
    expect(screen.queryByText(/published for service/)).toBeNull()
    expect(screen.queryByText(NOTICES.databaseFailed)).toBeNull()
  })
})
