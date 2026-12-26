import {
  ActionSheetIOS,
  type AccessibilityActionEvent,
  type PressableProps,
} from "react-native"
import { useTheme } from "./theme"

export type RowAction = { readonly label: string; readonly run: () => void }

type RowMenu = Required<
  Pick<
    PressableProps,
    "onLongPress" | "accessibilityActions" | "onAccessibilityAction"
  >
>

/**
 * The props of a row that opens a menu when it is held. VoiceOver lists the
 * same actions itself, without the menu.
 */
export function useRowMenu(actions: readonly RowAction[]): RowMenu {
  const { scheme } = useTheme()
  return {
    onLongPress: () =>
      ActionSheetIOS.showActionSheetWithOptions(
        {
          options: [...actions.map(({ label }) => label), "Cancel"],
          cancelButtonIndex: actions.length,
          userInterfaceStyle: scheme,
        },
        index => actions[index]?.run(),
      ),
    accessibilityActions: actions.map(({ label }) => ({ name: label, label })),
    onAccessibilityAction: ({ nativeEvent }: AccessibilityActionEvent) =>
      actions.find(({ label }) => label === nativeEvent.actionName)?.run(),
  }
}
