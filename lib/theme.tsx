import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react"
import { useColorScheme } from "react-native"
import { DARK, LIGHT, type Palette } from "./palette"

export type { Palette }

export const THEME_PREFERENCES = ["light", "dark", "automatic"] as const

/** "automatic" follows the phone. */
export type ThemePreference = (typeof THEME_PREFERENCES)[number]

export type ThemeStorage = {
  load: () => Promise<ThemePreference>
  save: (preference: ThemePreference) => Promise<void>
}

export type Theme = {
  palette: Palette
  scheme: "light" | "dark"
  preference: ThemePreference
  setPreference: (preference: ThemePreference) => void
}

const ThemeContext = createContext<Theme | null>(null)

export function ThemeProvider({
  children,
  storage,
}: {
  children: ReactNode
  storage: ThemeStorage
}) {
  const phoneScheme = useColorScheme() === "dark" ? "dark" : "light"
  const [preference, setPreference] = useState<ThemePreference>("automatic")

  useEffect(() => {
    let wanted = true
    storage.load().then(
      stored => {
        if (wanted) setPreference(stored)
      },
      () => {},
    )
    return () => {
      wanted = false
    }
  }, [storage])

  const theme = useMemo<Theme>(() => {
    const scheme = preference === "automatic" ? phoneScheme : preference
    return {
      scheme,
      palette: scheme === "dark" ? DARK : LIGHT,
      preference,
      setPreference: next => {
        setPreference(next)
        // If it can't be saved, it still applies until the app is closed.
        storage.save(next).catch(() => {})
      },
    }
  }, [preference, phoneScheme, storage])

  return <ThemeContext.Provider value={theme}>{children}</ThemeContext.Provider>
}

export function useTheme(): Theme {
  const theme = useContext(ThemeContext)
  if (theme === null) {
    throw new Error("useTheme must be used inside a ThemeProvider")
  }
  return theme
}
