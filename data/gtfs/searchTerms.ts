/**
 * Turns what someone typed into a pattern SQLite can search with.
 *
 * Both functions return an object rather than a string, so that forgetting to
 * check for null is a type error. SQLite would accept a null and then throw or
 * quietly match nothing.
 */

/** The okina, and everything a keyboard types in its place. */
const APOSTROPHES = /['`‘’ʻʼ]/g
const COMBINING_MARKS = /[\u0300-\u036f]/g

/** Feed names are plain ASCII, so "Kāne" has to search as "Kane". */
function withoutMacrons(text: string): string {
  return text.normalize("NFD").replace(COMBINING_MARKS, "")
}

/** For comparing a name with what someone typed. */
export function plainText(text: string): string {
  return withoutMacrons(text).replace(APOSTROPHES, "").trim().toLowerCase()
}

export type FtsQuery = { readonly match: string }

/** A prefix match on every word, for `SEARCH_BY_NAME`. */
export function toFtsQuery(input: string): FtsQuery | null {
  const words = plainText(input)
    .replace(/["*]/g, " ")
    .split(/\s+/)
    .filter(word => /[a-z0-9]/.test(word))
  if (words.length === 0) return null
  return { match: words.map(word => `"${word}"*`).join(" AND ") }
}

/** The same check without the index, for `STOPS_WITH_APOSTROPHE`. */
export function matchesWords(name: string, input: string): boolean {
  const words = wordsOf(name)
  return wordsOf(input).every(typed =>
    words.some(word => word.startsWith(typed)),
  )
}

const wordsOf = (text: string): string[] =>
  plainText(text)
    .split(/[^a-z0-9]+/)
    .filter(word => word !== "")

export type LikeQuery = {
  readonly anywhere: string
  readonly prefix: string
  /** Not escaped, because it is compared with `=`. */
  readonly exact: string
}

/** The patterns for `SEARCH_ROUTES`. A typed `%` or `_` means that character. */
export function toLikeQuery(input: string): LikeQuery | null {
  const exact = withoutMacrons(input).replace(APOSTROPHES, "").trim()
  if (exact === "") return null
  const escaped = exact.replace(/[\\%_]/g, "\\$&")
  return { anywhere: `%${escaped}%`, prefix: `${escaped}%`, exact }
}
