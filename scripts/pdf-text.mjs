/**
 * Prints the text of a PDF, without needing any other program:
 *
 *     node scripts/pdf-text.mjs docs/api/arrivalsJSON.pdf
 *
 * The PDFs of TheBus store most text as glyph numbers, which only their own
 * /ToUnicode table can turn into characters. Other tools find nothing in them.
 */

import { readFileSync } from "node:fs"
import { inflateSync } from "node:zlib"

const path = process.argv[2]
if (path === undefined) {
  console.error("usage: node scripts/pdf-text.mjs <file.pdf>")
  process.exit(1)
}

const buf = readFileSync(path)
// One character per byte, so positions in the text and in the file are the same.
const latin = buf.toString("latin1")

/** Where every object starts, by its number. */
const objectAt = new Map()
for (const match of latin.matchAll(/(\d+)\s+0\s+obj\b/g)) {
  objectAt.set(Number(match[1]), match.index)
}

/** The contents of an object, uncompressed. */
function streamOf(num) {
  const start = objectAt.get(num)
  if (start === undefined) return null

  // Or an object without contents would return those of the next one.
  const endobj = latin.indexOf("endobj", start)
  const keyword = latin.indexOf("stream", start)
  if (keyword === -1) return null
  if (endobj !== -1 && keyword > endobj) return null

  // A line break follows the keyword, in one of two forms.
  let from = keyword + 6
  if (buf[from] === 0x0d) from += 1
  if (buf[from] === 0x0a) from += 1

  const to = latin.indexOf("endstream", from)
  if (to === -1) return null

  const raw = buf.subarray(from, to)
  if (!/\/FlateDecode/.test(latin.slice(start, keyword)))
    return raw.toString("latin1")
  try {
    return inflateSync(raw).toString("latin1")
  } catch {
    // Fonts and images can't be read as text.
    return null
  }
}

/** Reads a /ToUnicode table: glyph number to text. */
function parseCMap(text) {
  const map = new Map()

  // Four hex digits per character. One glyph can be several characters.
  const decodeTarget = hex => {
    let out = ""
    for (let i = 0; i + 4 <= hex.length; i += 4) {
      out += String.fromCharCode(parseInt(hex.slice(i, i + 4), 16))
    }
    return out
  }

  for (const block of text.matchAll(/beginbfchar([\s\S]*?)endbfchar/g)) {
    for (const entry of block[1].matchAll(
      /<([0-9A-Fa-f]+)>\s*<([0-9A-Fa-f]+)>/g,
    )) {
      map.set(parseInt(entry[1], 16), decodeTarget(entry[2]))
    }
  }

  for (const block of text.matchAll(/beginbfrange([\s\S]*?)endbfrange/g)) {
    for (const entry of block[1].matchAll(
      /<([0-9A-Fa-f]+)>\s*<([0-9A-Fa-f]+)>\s*<([0-9A-Fa-f]+)>/g,
    )) {
      const low = parseInt(entry[1], 16)
      const high = parseInt(entry[2], 16)
      const target = parseInt(entry[3], 16)
      for (let id = low; id <= high; id += 1) {
        map.set(id, String.fromCharCode(target + (id - low)))
      }
    }
  }

  return map
}

/** The table of every font that has one, by object number. */
const glyphMaps = new Map()
for (const [num, offset] of objectAt) {
  const header = latin.slice(offset, offset + 700)
  const ref = header.match(/\/ToUnicode\s+(\d+)\s+0\s+R/)
  if (ref === null) continue
  const cmap = streamOf(Number(ref[1]))
  if (cmap !== null) glyphMaps.set(num, parseCMap(cmap))
}

/** What the pages call a font, like F1, to its object number. */
const fontByName = new Map()
for (const dict of latin.matchAll(/\/Font\s*<<([^>]*)>>/g)) {
  for (const entry of dict[1].matchAll(/\/(\w+)\s+(\d+)\s+0\s+R/g)) {
    fontByName.set(entry[1], Number(entry[2]))
  }
}

const pieces = []

for (const [num] of objectAt) {
  const body = streamOf(num)
  // Only pages of text do both.
  if (body === null || !/\bTf\b/.test(body) || !/\bTJ\b|\bTj\b/.test(body))
    continue

  let font = null

  const decodeHex = hex => {
    const digits = hex.replace(/\s+/g, "")
    let out = ""
    for (let i = 0; i + 4 <= digits.length; i += 4) {
      out += font?.get(parseInt(digits.slice(i, i + 4), 16)) ?? ""
    }
    return out
  }

  const unescape = text =>
    text.replace(/\\([nrt()\\])/g, (_, char) =>
      char === "n" ? "\n" : char === "r" ? "\r" : char === "t" ? "\t" : char,
    )

  const tokens = body.matchAll(
    /\/(\w+)\s+[\d.]+\s+Tf|<([0-9A-Fa-f\s]+)>\s*Tj|\(((?:[^()\\]|\\.)*)\)\s*Tj|\[((?:[^\]])*)\]\s*TJ|\bT\*|\bTd\b|\bTD\b|\bET\b/g,
  )

  for (const token of tokens) {
    if (token[1] !== undefined) {
      font = glyphMaps.get(fontByName.get(token[1])) ?? null
    } else if (token[2] !== undefined) {
      pieces.push(decodeHex(token[2]))
    } else if (token[3] !== undefined) {
      pieces.push(unescape(token[3]))
    } else if (token[4] !== undefined) {
      // A large gap between two pieces is a space.
      let line = ""
      for (const part of token[4].matchAll(
        /<([0-9A-Fa-f\s]+)>|\(((?:[^()\\]|\\.)*)\)|(-?[\d.]+)/g,
      )) {
        if (part[1] !== undefined) line += decodeHex(part[1])
        else if (part[2] !== undefined) line += unescape(part[2])
        else if (Number(part[3]) < -180) line += " "
      }
      pieces.push(line)
    } else {
      // These start a new line.
      pieces.push("\n")
    }
  }
}

const text = pieces.join("").replace(/\n{3,}/g, "\n\n")

/**
 * Finding nothing means that this script can't read the file, not that it is empty.
 * It can't handle encryption, or objects that are packed together.
 */
if (text.trim() === "") {
  console.error(`pdf-text: extracted no text from ${path}.`)
  if (/\/Encrypt\b/.test(latin)) {
    console.error(
      "  The document is encrypted; its streams cannot be inflated.",
    )
  }
  if (/\/ObjStm\b/.test(latin)) {
    console.error(
      "  It uses object streams, which this script does not unpack.",
    )
  }
  process.exit(1)
}

console.log(text)
