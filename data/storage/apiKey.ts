import * as SecureStore from "expo-secure-store"
import type { ApiKeyStorage } from "@/data/thebus/provider"

const KEY = "thebus.appId.v1"

/** Keeps the API key in the keychain. */
export const apiKeyStorage: ApiKeyStorage = {
  /** Null if there is none, or if it can't be read. Then the app asks again. */
  load: async () => {
    const stored = await SecureStore.getItemAsync(KEY).catch(() => null)
    return stored?.trim() || null
  },
  /** Trims the key: iOS often pastes a line break, which TheBus rejects. */
  save: async key => {
    const trimmed = key.trim()
    if (trimmed === "") await SecureStore.deleteItemAsync(KEY)
    else await SecureStore.setItemAsync(KEY, trimmed)
  },
  clear: () => SecureStore.deleteItemAsync(KEY),
}
