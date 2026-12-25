import { ActionSheetIOS } from "react-native"

export type RowAction = { readonly label: string; readonly run: () => void }

/** Shows the long-press menu of a row, in the app's own light or dark mode. */
export function showRowMenu(
  actions: readonly RowAction[],
  scheme: "light" | "dark",
): void {
  if (actions.length === 0) return
  ActionSheetIOS.showActionSheetWithOptions(
    {
      options: [...actions.map(action => action.label), "Cancel"],
      cancelButtonIndex: actions.length,
      userInterfaceStyle: scheme,
    },
    index => actions[index]?.run(),
  )
}
