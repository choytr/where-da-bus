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
  const terms = withoutMacrons(input)
    .replace(/["*]/g, " ")
    .split(/\s+/)
    .filter(term => /[a-z0-9]/i.test(term))
  if (terms.length === 0) return null
  return { match: terms.map(toFtsTerm).join(" AND ") }
}

/** The feed drops most okinas ("KANEOHE") but keeps some ("HO'OPILI"). */
function toFtsTerm(term: string): string {
  const joined = term.replace(APOSTROPHES, "")
  if (joined === term || joined === "") return `"${term}"*`
  return `("${term.replace(APOSTROPHES, "'")}"* OR "${joined}"*)`
}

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
