import { useState } from "react"
import { StyleSheet, Text, View } from "react-native"
import {
  ActionRow,
  Footnote,
  Group,
  useDivider,
} from "@/components/SettingsGroup"
import { feedValidity, formatFeedDate, timeAgo } from "@/data/gtfs/feedValidity"
import { useOpenDatabase } from "@/data/gtfs/GtfsProvider"
import { useGtfsQueries } from "@/data/gtfs/queries"
import { loadLastChecked } from "@/data/gtfs/update/installed"
import { updateStopData } from "@/data/gtfs/update/update"
import { useTheme } from "@/lib/theme"
import { useNow } from "@/lib/useNow"
import { useQuery } from "@/lib/useQuery"

type Check = "idle" | "checking" | "up-to-date" | "installed" | "failed"

const RESULTS: Record<Check, string | null> = {
  idle: null,
  checking: null,
  "up-to-date": "Your stop data is the latest published.",
  installed:
    "New stop data downloaded. It will be used the next time you open the app.",
  failed:
    "Could not reach the stop-data service. The data on this device is unchanged.",
}

/** How old the stop data in use is, and a way to look for a newer copy. */
export function StopDataSection() {
  const { palette } = useTheme()
  const divider = useDivider()
  const { feedEndDate } = useGtfsQueries()
  const { data: feedEnd = null } = useQuery("feed", feedEndDate)
  const openDatabase = useOpenDatabase()
  const now = useNow(60_000)
  // Asks again each time, because the app also checks in the background.
  const { latest: lastChecked = null, reload } = useQuery(
    `${now.getTime()}`,
    loadLastChecked,
  )
  const [check, setCheck] = useState<Check>("idle")

  const checkNow = async () => {
    setCheck("checking")
    setCheck(await updateStopData().catch(() => "failed" as const))
    reload()
  }

  const copy =
    openDatabase === null
      ? "Using the copy that came with the app."
      : `Using the copy published ${formatFeedDate(new Date(openDatabase.builtAt))}.`
  const checked =
    lastChecked === null
      ? "Not checked for updates yet."
      : `Last checked ${timeAgo(lastChecked, now)}.`
  const result = RESULTS[check]

  return (
    <>
      <Group title="STOP DATA">
        <Text style={[styles.text, { color: palette.text }]}>
          {describeFeed(feedEnd, now)}
        </Text>
        <View style={divider}>
          <Text style={[styles.text, { color: palette.muted }]}>
            {`${copy}\n${checked}`}
          </Text>
        </View>
        <ActionRow
          label={check === "checking" ? "Checking…" : "Check now"}
          disabled={check === "checking"}
          busy={check === "checking"}
          onPress={() => void checkNow()}
        />
      </Group>
      {result === null ? null : (
        <Footnote warning={check === "failed"}>{result}</Footnote>
      )}
      <Footnote>
        Arrival times always come from the live service and are never read from
        this copy.
      </Footnote>
    </>
  )
}

function describeFeed(feedEnd: string | null, now: Date): string {
  const validity = feedValidity(feedEnd, now)
  if (validity.state === "unknown") {
    return "This copy does not state how long it was published for."
  }
  const published = `Published for service through ${formatFeedDate(validity.endsOn)}.`
  return validity.state === "expired"
    ? `${published} A few stop names and locations may have changed since.`
    : published
}

const styles = StyleSheet.create({
  text: { fontSize: 14, lineHeight: 20, padding: 14 },
})
