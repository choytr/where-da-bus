import { Suspense } from "react"
import { Text } from "react-native"
import { act, render, screen } from "@testing-library/react-native"
import { GtfsProvider } from "@/data/gtfs/GtfsProvider"

const mockImport: jest.Mock<Promise<void>> = jest.fn(async () => {
  // Without an end, opening it over and over would fill up the memory.
  if (mockImport.mock.calls.length > 5) await new Promise(() => {})
})

// The real provider of expo-sqlite, on top of a made-up native module.
jest.mock("expo-modules-core", () => {
  const real = jest.requireActual("expo-modules-core")
  const sqlite = {
    defaultDatabaseDirectory: "/databases",
    ensureDatabasePathExistsAsync: async () => {},
    importAssetDatabaseAsync: () => mockImport(),
    NativeDatabase: class {
      initAsync = async () => {}
      execAsync = async () => {}
      closeAsync = async () => {}
    },
    NativeStatement: class {},
    NativeSession: class {},
  }
  return {
    ...real,
    requireNativeModule: (name: string) =>
      name === "ExpoSQLite" ? sqlite : real.requireNativeModule(name),
  }
})
jest.mock("@/data/gtfs/update/update", () => ({
  chooseDatabase: async () => null,
  removeOldDatabases: async () => {},
  updateStopData: async () => "up-to-date",
}))
// It would keep trying to connect, and Jest would never exit.
jest.mock("expo/devtools", () => ({
  getDevToolsPluginClientAsync: () => new Promise(() => {}),
}))
jest.mock("expo-asset", () => ({
  Asset: {
    fromModule: () => ({
      downloadAsync: async () => ({ localUri: "file:///gtfs.db" }),
    }),
  },
}))

it("opens the bundled database once, and then shows the app", async () => {
  await render(
    <Suspense fallback={<Text>Loading</Text>}>
      <GtfsProvider loading={<Text>Loading</Text>}>
        <Text>The app</Text>
      </GtfsProvider>
    </Suspense>,
  )
  for (let turn = 0; turn < 20; turn += 1) {
    await act(async () => new Promise(resolve => setImmediate(resolve)))
  }
  expect(mockImport).toHaveBeenCalledTimes(1)
  screen.getByText("The app")
})
