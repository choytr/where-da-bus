import { ActionSheetIOS } from "react-native"

/** Opens no menu, and lets a test read or choose what the last one offered. */
export function mockRowMenu() {
  const open = jest
    .spyOn(ActionSheetIOS, "showActionSheetWithOptions")
    .mockImplementation(() => {})
  const labels = () => open.mock.lastCall?.[0].options ?? []
  return {
    open,
    labels,
    choose(label: string) {
      const index = labels().indexOf(label)
      if (index < 0) throw new Error(`No "${label}" in the menu`)
      open.mock.lastCall?.[1](index)
    },
  }
}
