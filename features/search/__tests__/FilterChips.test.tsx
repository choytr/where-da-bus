import { fireEvent, screen } from "@testing-library/react-native"
import { FilterChips } from "@/features/search/FilterChips"
import { renderScreen } from "@/testing/screen"

it("offers the given filters, and says which one is on", async () => {
  const onSelect = jest.fn()
  await renderScreen(
    <FilterChips
      filters={["stops", "routes"]}
      selected="stops"
      onSelect={onSelect}
    />,
  )
  expect(screen.getByLabelText("Search by stops")).toBeSelected()
  expect(screen.getByLabelText("Search by routes")).not.toBeSelected()
  expect(screen.queryByLabelText("Search by address")).toBeNull()

  await fireEvent.press(screen.getByLabelText("Search by routes"))
  expect(onSelect).toHaveBeenCalledWith("routes")
})
