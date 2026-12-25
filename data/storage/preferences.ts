import AsyncStorage from "@react-native-async-storage/async-storage"
import {
  THEME_PREFERENCES,
  type ThemePreference,
  type ThemeStorage,
} from "@/lib/theme"

const KEY = "theme.v1"

/** Falls back to "automatic" for anything it can't read. */
export const themeStorage: ThemeStorage = {
  load: async () => {
    const stored = await AsyncStorage.getItem(KEY).catch(() => null)
    return isThemePreference(stored) ? stored : "automatic"
  },
  save: preference => AsyncStorage.setItem(KEY, preference),
}

function isThemePreference(value: string | null): value is ThemePreference {
  return THEME_PREFERENCES.some(preference => preference === value)
}
