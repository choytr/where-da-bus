import type { ApiKeyStorage } from "@/data/thebus/provider"

export const API_KEY = "3f7c1e92-8a4b-4d16-9f03-c5e28b71da40"

/** Keeps the API key in memory. `stored()` is what the keychain would hold. */
export function memoryKeyStorage(initial: string | null = API_KEY) {
  let key = initial
  return {
    load: jest.fn<ReturnType<ApiKeyStorage["load"]>, []>(async () => key),
    save: jest.fn(async (next: string) => {
      key = next
    }),
    clear: jest.fn(async () => {
      key = null
    }),
    stored: () => key,
  }
}
