const METERS_PER_DEGREE_LAT = 111320

/**
 * Turns positions into meters east and north of a point. Treats the ground as
 * flat, which is close enough for one island.
 */
function projector(reference) {
  const lonScale = Math.cos((reference.lat * Math.PI) / 180)
  return point => ({
    x: (point.lon - reference.lon) * METERS_PER_DEGREE_LAT * lonScale,
    y: (point.lat - reference.lat) * METERS_PER_DEGREE_LAT,
  })
}

/**
 * To the segment, not to the endless line through it. Otherwise the loops at the
 * end of a route would collapse.
 */
function distanceToSegment(p, a, b) {
  const dx = b.x - a.x
  const dy = b.y - a.y
  const lengthSquared = dx * dx + dy * dy

  if (lengthSquared === 0) return Math.hypot(p.x - a.x, p.y - a.y)

  const t = Math.max(
    0,
    Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / lengthSquared),
  )
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy))
}

/**
 * Leaves out the points that are within the tolerance of the line without them.
 * This is the Douglas-Peucker algorithm.
 */
export function simplify(points, toleranceMeters) {
  if (points.length <= 2) return [...points]

  const project = projector(points[0])
  const flat = points.map(project)

  const keep = new Array(points.length).fill(false)
  keep[0] = true
  keep[points.length - 1] = true

  // A stack instead of recursion, because a line can have thousands of points.
  const stack = [[0, points.length - 1]]
  while (stack.length > 0) {
    const [first, last] = stack.pop()
    let furthest = -1
    let furthestDistance = toleranceMeters

    for (let i = first + 1; i < last; i += 1) {
      const distance = distanceToSegment(flat[i], flat[first], flat[last])
      if (distance > furthestDistance) {
        furthest = i
        furthestDistance = distance
      }
    }

    if (furthest === -1) continue

    keep[furthest] = true
    stack.push([first, furthest], [furthest, last])
  }

  return points.filter((_, index) => keep[index])
}
