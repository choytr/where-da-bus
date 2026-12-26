import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react"
import { SQLiteProvider, type SQLiteDatabase } from "expo-sqlite"
import bundledDatabase from "@/assets/db/gtfs.db"
import { schedule } from "@/lib/schedule"
import { BUNDLED_FILE, type InstalledDatabase } from "./update/installed"
import {
  chooseDatabase,
  removeOldDatabases,
  updateStopData,
} from "./update/update"

/** Leaves the network to the map and the first arrivals while the app starts. */
const UPDATE_DELAY_MS = 2_000

/**
 * One object for good: `SQLiteProvider` opens the database again whenever it
 * gets another one, and creating it while rendering makes that go on forever.
 */
const BUNDLED_SOURCE = { assetId: bundledDatabase, forceOverwrite: true }

const OpenDatabaseContext = createContext<InstalledDatabase | null>(null)

/** The downloaded database in use, or null for the one that came with the app. */
export function useOpenDatabase(): InstalledDatabase | null {
  return useContext(OpenDatabaseContext)
}

async function makeReadOnly(db: SQLiteDatabase): Promise<void> {
  await db.execAsync("PRAGMA query_only = ON;")
}

/** Fails silently: the open database still works, and Settings shows the date. */
function BackgroundUpdate({ openFile }: { openFile: string }) {
  useEffect(
    () =>
      schedule(() => {
        // In this order, so that the cleanup never sees a half-installed update.
        void removeOldDatabases(openFile)
          .catch(() => {})
          .then(() => updateStopData())
          .catch(() => {})
      }, UPDATE_DELAY_MS),
    [openFile],
  )
  return null
}

/**
 * Opens the stop database for `useGtfsQueries`, then looks for a newer one. An
 * update waits for the next launch, because switching databases would remount
 * every screen.
 *
 * Suspends while the database opens, and throws if it can't be opened.
 */
export function GtfsProvider({
  children,
  loading,
}: {
  children: ReactNode
  loading: ReactNode
}) {
  // Undefined until the choice is made.
  const [chosen, setChosen] = useState<InstalledDatabase | null>()

  useEffect(() => {
    let mounted = true
    void chooseDatabase()
      .catch(() => null)
      .then(database => {
        if (mounted) setChosen(database)
      })
    return () => {
      mounted = false
    }
  }, [])

  if (chosen === undefined) return loading

  return (
    <OpenDatabaseContext value={chosen}>
      <SQLiteProvider
        databaseName={chosen?.file ?? BUNDLED_FILE}
        // Only for the bundled file, or it would overwrite the downloaded one.
        assetSource={chosen === null ? BUNDLED_SOURCE : undefined}
        onInit={makeReadOnly}
        useSuspense
      >
        <BackgroundUpdate openFile={chosen?.file ?? BUNDLED_FILE} />
        {children}
      </SQLiteProvider>
    </OpenDatabaseContext>
  )
}
