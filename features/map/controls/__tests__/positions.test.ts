import { controlPositions } from "../positions"

const tops = (hasRoute: boolean, hasNotice: boolean) =>
  controlPositions(59, { hasRoute, hasNotice })

it("puts every control clear of the one above it", () => {
  expect(tops(true, true)).toEqual({
    searchBar: 71,
    routePill: 127,
    notice: 171,
    buttons: 223,
    compass: 279,
  })
})

it("leaves no gap for what isn't there", () => {
  expect(tops(false, false)).toMatchObject({ buttons: 127, compass: 183 })
  expect(tops(true, false)).toMatchObject({ buttons: 171 })
  expect(tops(false, true)).toMatchObject({ notice: 127, buttons: 179 })
})
