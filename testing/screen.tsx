import type { ReactElement } from "react"
import { fireEvent, render, screen } from "@testing-library/react-native"
import { SafeAreaProvider, type Metrics } from "react-native-safe-area-context"
import { TestTheme } from "./theme"

/** An iPhone with a Dynamic Island. */
export const METRICS: Metrics = {
  frame: { x: 0, y: 0, width: 393, height: 852 },
  insets: { top: 59, left: 0, right: 0, bottom: 34 },
}

/** Renders a screen with the theme and safe area that the app gives it. */
export function renderScreen(element: ReactElement) {
  return render(element, {
    wrapper: ({ children }) => (
      <SafeAreaProvider initialMetrics={METRICS}>
        <TestTheme>{children}</TestTheme>
      </SafeAreaProvider>
    ),
  })
}

/** One of several things with the same label. */
export function nthByLabel(label: string, index: number) {
  const found = screen.getAllByLabelText(label)[index]
  if (found === undefined) throw new Error(`Not enough "${label}"`)
  return found
}

export const pressNth = (label: string, index: number) =>
  fireEvent.press(nthByLabel(label, index))
