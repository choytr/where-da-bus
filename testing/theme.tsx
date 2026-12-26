import type { ReactNode } from "react"
import {
  ThemeProvider,
  type ThemePreference,
  type ThemeStorage,
} from "@/lib/theme"

/** Keeps the preference in memory. `stored()` is what the phone would hold. */
export function memoryThemeStorage(initial: ThemePreference = "automatic") {
  let preference = initial
  return {
    load: jest.fn<ReturnType<ThemeStorage["load"]>, []>(async () => preference),
    save: jest.fn(async (next: ThemePreference) => {
      preference = next
    }),
    stored: () => preference,
  }
}

export function TestTheme({
  children,
  preference,
}: {
  children: ReactNode
  preference?: ThemePreference
}) {
  return (
    <ThemeProvider storage={memoryThemeStorage(preference)}>
      {children}
    </ThemeProvider>
  )
}
