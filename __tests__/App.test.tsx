import { use, type ReactNode } from "react"
import { Text } from "react-native"
import { act, cleanup, render, screen } from "@testing-library/react-native"
import { SQLiteProvider } from "expo-sqlite"
import { useSafeAreaInsets } from "react-native-safe-area-context"
import { AppShell } from "@/AppShell"
import { useOpenDatabase } from "@/data/gtfs/GtfsProvider"
import {
  chooseDatabase,
  removeOldDatabases,
  updateStopData,
} from "@/data/gtfs/update/update"
import { useTheBus } from "@/data/thebus"
import { published } from "@/testing/databaseFiles"
import { deferred } from "@/testing/deferred"
import { memoryKeyStorage } from "@/testing/keyStorage"

jest.mock("expo-sqlite", () => ({ SQLiteProvider: jest.fn() }))
jest.mock("@/data/gtfs/update/update", () => ({
  chooseDatabase: jest.fn(),
  removeOldDatabases: jest.fn(),
  updateStopData: jest.fn(),
}))

let mockKeys: ReturnType<typeof memoryKeyStorage>
jest.mock("@/data/storage/apiKey", () => ({
  apiKeyStorage: {
    load: () => mockKeys.load(),
    save: (key: string) => mockKeys.save(key),
    clear: () => mockKeys.clear(),
  },
}))

// The real value comes from the phone, and null would render nothing at all.
jest.mock("react-native-safe-area-context", () => ({
  ...jest.requireActual("react-native-safe-area-context"),
  initialWindowMetrics: {
    frame: { x: 0, y: 0, width: 393, height: 852 },
    insets: { top: 59, left: 0, right: 0, bottom: 34 },
  },
}))

jest.mock("react-native-gesture-handler", () => {
  const { View } =
    jest.requireActual<typeof import("react-native")>("react-native")
  return {
    GestureHandlerRootView: (props: object) => (
      <View {...props} testID="gesture root" />
    ),
  }
})

const provider = jest.mocked(SQLiteProvider)
const opened = () => provider.mock.lastCall?.[0]

/** Uses everything that `AppShell` provides, and fails without any of it. */
function Screen() {
  const { top } = useSafeAreaInsets()
  useTheBus()
  const file = useOpenDatabase()?.file ?? "the bundled one"
  return <Text>{`${top} above, reading ${file}`}</Text>
}

const show = (screen = <Screen />) => render(<AppShell>{screen}</AppShell>)

beforeEach(() => {
  jest.clearAllMocks()
  mockKeys = memoryKeyStorage()
  provider.mockImplementation(({ children }) => children)
  jest.mocked(chooseDatabase).mockResolvedValue(null)
  jest.mocked(removeOldDatabases).mockResolvedValue()
  jest.mocked(updateStopData).mockResolvedValue("up-to-date")
})

it("gives the screens the safe area, the client and the database", async () => {
  await show()
  screen.getByText("59 above, reading the bundled one")
  screen.getByTestId("gesture root")
})

describe("opening the database", () => {
  it("copies the bundled one again, in case the app was updated", async () => {
    await show()
    expect(opened()).toMatchObject({
      databaseName: "gtfs.db",
      assetSource: { forceOverwrite: true },
    })
  })

  it("never overwrites a downloaded one", async () => {
    jest.mocked(chooseDatabase).mockResolvedValue(published)
    await show()
    expect(opened()?.databaseName).toBe(published.file)
    expect(opened()?.assetSource).toBeUndefined()
    screen.getByText(`59 above, reading ${published.file}`)
  })

  it("uses the bundled one if it can't tell what was downloaded", async () => {
    jest.mocked(chooseDatabase).mockRejectedValue(new Error("no storage"))
    await show()
    expect(opened()?.databaseName).toBe("gtfs.db")
  })

  it("says that it is opening", async () => {
    const never = new Promise<ReactNode>(() => {})
    provider.mockImplementation(() => use(never))
    await show()
    screen.getByText("Opening stop data…")
  })
})

describe("looking for newer stop data", () => {
  beforeEach(() => {
    // Rendering waits for the ones that aren't faked.
    jest.useFakeTimers({
      doNotFake: ["setImmediate", "queueMicrotask", "nextTick"],
    })
  })

  afterEach(async () => {
    await cleanup()
    jest.useRealTimers()
  })

  const twoSecondsLater = () =>
    act(async () => {
      jest.advanceTimersByTime(2000)
    })

  it("waits until the app has started", async () => {
    await show()
    expect(updateStopData).not.toHaveBeenCalled()
    await twoSecondsLater()
    expect(updateStopData).toHaveBeenCalled()
  })

  it("only starts once the old databases are gone", async () => {
    const cleanedUp = deferred<void>()
    jest.mocked(removeOldDatabases).mockReturnValue(cleanedUp.promise)
    await show()
    await twoSecondsLater()
    expect(removeOldDatabases).toHaveBeenCalledWith("gtfs.db")
    expect(updateStopData).not.toHaveBeenCalled()

    await act(async () => cleanedUp.resolve())
    expect(updateStopData).toHaveBeenCalled()
  })
})

describe("when something breaks", () => {
  // React logs every error, even the ones a boundary catches.
  beforeEach(() => void jest.spyOn(console, "error").mockReturnValue())
  afterEach(() => jest.restoreAllMocks())

  it("only suggests reinstalling if the database won't open", async () => {
    provider.mockImplementation(() => {
      throw new Error("file is not a database")
    })
    await show()
    screen.getByText("Stop data unavailable")
    screen.getByText(/Reinstalling/)
    screen.getByText(/unofficial app/i)
  })

  it("doesn't blame the database for a broken screen", async () => {
    const Broken = () => {
      throw new Error("a screen crashed")
    }
    await show(<Broken />)
    screen.getByText("Something went wrong")
    expect(screen.queryByText("Stop data unavailable")).toBeNull()
  })
})

it("asks for a key before it opens anything", async () => {
  mockKeys = memoryKeyStorage(null)
  await show()
  screen.getByText("Add your API key")
  expect(provider).not.toHaveBeenCalled()
})
