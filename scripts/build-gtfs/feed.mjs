import { mkdir, writeFile } from "node:fs/promises"
import path from "node:path"

/** Not webapps.thebus.org, which other sites link to but is gone. */
const FEED_URL =
  "https://www.thebus.org/transitdata/production/google_transit.zip"

/** publish.mjs downloads the feed, and build.mjs then has to use that one. */
export const CACHE_FOLDER = path.resolve(
  import.meta.dirname,
  "../../.gtfs-cache",
)
export const FEED_FILE = path.join(CACHE_FOLDER, "google_transit.zip")

/** Downloads Oahu's stop data to `FEED_FILE`, and returns what's in it. */
export async function downloadFeed() {
  console.log(`Downloading ${FEED_URL}`)
  const response = await fetch(FEED_URL)
  if (!response.ok) {
    throw new Error(`Feed download failed: HTTP ${response.status}`)
  }
  const bytes = Buffer.from(await response.arrayBuffer())
  await mkdir(CACHE_FOLDER, { recursive: true })
  await writeFile(FEED_FILE, bytes)
  return bytes
}
