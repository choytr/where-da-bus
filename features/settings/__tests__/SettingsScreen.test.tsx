import { Alert } from "react-native"
import AsyncStorage from "@react-native-async-storage/async-storage"
import { act, cleanup, fireEvent, screen } from "@testing-library/react-native"
import { useOpenDatabase } from "@/data/gtfs/GtfsProvider"
import { saveLastChecked } from "@/data/gtfs/update/installed"
import { chooseDatabase, updateStopData } from "@/data/gtfs/update/update"
import { TheBusProvider } from "@/data/thebus"
import { SettingsScreen } from "@/features/settings/SettingsScreen"
import { ATTRIBUTION, DISCLAIMER } from "@/lib/legal"
import { mockAppState } from "@/testing/appState"
import { deferred } from "@/testing/deferred"
import { queries } from "@/testing/gtfs"
import { API_KEY, memoryKeyStorage } from "@/testing/keyStorage"
import { renderScreen } from "@/testing/screen"

jest.mock("@/data/gtfs/queries")
jest.mock("@/data/gtfs/GtfsProvider", () => ({ useOpenDatabase: jest.fn() }))
jest.mock("@/data/gtfs/update/update", () => ({
  chooseDatabase: jest.fn(),
  updateStopData: jest.fn(),
}))

const NEW_KEY = "9b2d4f60-1c3a-4e57-8d09-2a6f4b8c1e35"

const update = jest.mocked(updateStopData)
let keys: ReturnType<typeof memoryKeyStorage>

const show = () =>
  renderScreen(
    <TheBusProvider storage={keys}>
      <SettingsScreen />
    </TheBusProvider>,
  )

beforeEach(async () => {
  keys = memoryKeyStorage()
  jest.mocked(useOpenDatabase).mockReturnValue(null)
  jest.mocked(chooseDatabase).mockReset().mockResolvedValue(null)
  update.mockReset().mockResolvedValue("up-to-date")
  await AsyncStorage.clear()
})

it("carries the attribution and the disclaimer", async () => {
  await show()
  screen.getByText(ATTRIBUTION)
  screen.getByText(DISCLAIMER)
})

it("changes the appearance, and marks it with more than a color", async () => {
  await show()
  expect(screen.getByRole("radio", { name: "Automatic" })).toBeSelected()

  await fireEvent.press(screen.getByRole("radio", { name: "Dark" }))
  expect(screen.getByRole("radio", { name: "Dark" })).toBeSelected()
  expect(screen.getByRole("radio", { name: "Automatic" })).not.toBeSelected()
  expect(screen.getAllByText("✓")).toHaveLength(1)
})

describe("the stop data", () => {
  it.each([
    ["20200101", /through 1 January 2020\. A few .* may have changed/],
    ["21000101", "Published for service through 1 January 2100."],
    [null, "This copy does not state how long it was published for."],
  ])("describes a feed that ends on %s", async (endDate, text) => {
    queries.feedEndDate.mockResolvedValue(endDate)
    await show()
    screen.getByText(text)
  })

  it("came with the app, and was never checked", async () => {
    await show()
    screen.getByText(/the copy that came with the app. Not checked/)
  })

  it("says how old a downloaded copy is, and when it last looked", async () => {
    jest
      .mocked(useOpenDatabase)
      .mockReturnValue({
        file: "gtfs-v3-20260810T120000Z.db",
        builtAt: "2026-08-10T12:00:00Z",
      })
    await saveLastChecked(new Date(Date.now() - 2 * 60 * 60 * 1000))
    await show()
    screen.getByText(/published 10 August 2026. Last checked 2 hours ago/)
  })

  it("says that there is nothing newer", async () => {
    await show()
    await fireEvent.press(screen.getByText("Check now"))
    screen.getByText(/the latest published/)
  })

  describe("with a newer copy", () => {
    const august = {
      file: "gtfs-v3-20260810T120000Z.db",
      builtAt: "2026-08-10T12:00:00Z",
    }
    const december = {
      file: "gtfs-v3-20261225T120000Z.db",
      builtAt: "2026-12-25T12:00:00Z",
    }
    const waiting = /published 25 December 2026, is downloaded.*open it again/

    it("says to reopen the app once a check has installed it", async () => {
      jest.mocked(useOpenDatabase).mockReturnValue(august)
      jest.mocked(chooseDatabase).mockResolvedValue(august)
      update.mockImplementation(async () => {
        jest.mocked(chooseDatabase).mockResolvedValue(december)
        return "installed"
      })
      await show()
      expect(screen.queryByText(waiting)).toBeNull()

      await fireEvent.press(screen.getByText("Check now"))
      screen.getByText(waiting)
    })

    it("keeps saying so, also if it was installed in the background", async () => {
      jest.mocked(useOpenDatabase).mockReturnValue(august)
      jest.mocked(chooseDatabase).mockResolvedValue(december)
      await show()
      screen.getByText(waiting)

      await fireEvent.press(screen.getByText("Check now"))
      screen.getByText(waiting)
      expect(screen.queryByText(/the latest published/)).toBeNull()
    })

    it("no longer says so after opening it", async () => {
      jest.mocked(useOpenDatabase).mockReturnValue(december)
      jest.mocked(chooseDatabase).mockResolvedValue(december)
      await show()
      expect(screen.queryByText(waiting)).toBeNull()
    })
  })

  it("says that a check failed, and that nothing changed", async () => {
    update.mockRejectedValue(new Error("offline"))
    await show()
    await fireEvent.press(screen.getByText("Check now"))
    screen.getByText(/Could not reach the stop-data service.*unchanged/)
  })

  it("shows the new time of the check afterwards", async () => {
    update.mockImplementation(async () => {
      await saveLastChecked(new Date())
      return "up-to-date"
    })
    await show()
    await fireEvent.press(screen.getByText("Check now"))
    screen.getByText(/Last checked just now/)
  })

  it("notices a check in the background, and that time passes", async () => {
    const setAppState = mockAppState()
    await show()
    screen.getByText(/Not checked/)

    await saveLastChecked(new Date())
    await setAppState("active")
    screen.getByText(/Last checked just now/)

    jest.useFakeTimers({
      now: Date.now() + 3 * 60 * 60 * 1000,
      doNotFake: ["setImmediate", "queueMicrotask", "nextTick"],
    })
    await setAppState("active")
    screen.getByText(/Last checked 3 hours ago/)
    await cleanup()
    jest.useRealTimers()
  })

  it("checks once at a time", async () => {
    const check = deferred<"up-to-date">()
    update.mockReturnValue(check.promise)
    await show()
    await fireEvent.press(screen.getByText("Check now"))
    expect(screen.getByRole("button", { name: "Checking…" })).toBeDisabled()

    await act(async () => check.resolve("up-to-date"))
    expect(screen.getByRole("button", { name: "Check now" })).toBeEnabled()
  })
})

describe("the API key", () => {
  const field = () => screen.getByLabelText("Replacement API key")
  const replaceWith = async (key: string) => {
    await fireEvent.changeText(field(), key)
    await fireEvent.press(screen.getByText("Save key"))
  }
  const removeAndConfirm = async () => {
    const alert = jest.spyOn(Alert, "alert").mockImplementation(() => {})
    await fireEvent.press(screen.getByText("Remove key"))
    expect(keys.clear).not.toHaveBeenCalled()
    const buttons = alert.mock.lastCall?.[2]
    const remove = buttons?.find(button => button.text === "Remove")
    await act(async () => remove?.onPress?.())
  }

  it("is hidden except for its end, until asked to show it", async () => {
    await show()
    screen.getByText("••••••••••••da40")
    expect(field()).toHaveProp("secureTextEntry", true)

    await fireEvent.press(screen.getByLabelText("Show key"))
    screen.getByText(API_KEY)
    expect(field()).toHaveProp("secureTextEntry", false)

    await fireEvent.press(screen.getByLabelText("Hide key"))
    expect(screen.queryByText(API_KEY)).toBeNull()
  })

  it("can be replaced, without the spaces around the new one", async () => {
    await show()
    await replaceWith(`  ${NEW_KEY}\n`)
    expect(keys.stored()).toBe(NEW_KEY)
    expect(field()).toHaveProp("value", "")
  })

  it("says so if the new one can't be saved, and keeps it to retry", async () => {
    keys.save.mockRejectedValue(new Error("keychain unavailable"))
    await show()
    await replaceWith(NEW_KEY)
    screen.getByText(/could not be saved/)
    expect(field()).toHaveProp("value", NEW_KEY)
  })

  it("is only removed after confirming", async () => {
    await show()
    await removeAndConfirm()
    expect(keys.stored()).toBeNull()
  })

  it("says so if it can't be removed", async () => {
    keys.clear.mockRejectedValue(new Error("keychain unavailable"))
    await show()
    await removeAndConfirm()
    screen.getByText(/could not be removed/)
  })

  it("explains that unused keys are deleted, and how to get another", async () => {
    await show()
    screen.getByText(/six months/)
    screen.getByText("https://api.thebus.org/NewAccount/")
  })
})
