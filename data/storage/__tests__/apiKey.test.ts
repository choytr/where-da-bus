import * as SecureStore from "expo-secure-store"
import { API_KEY } from "@/testing/keyStorage"
import { apiKeyStorage } from "../apiKey"

let mockKeychain = new Map<string, string>()
jest.mock("expo-secure-store", () => ({
  getItemAsync: jest.fn(async (key: string) => mockKeychain.get(key) ?? null),
  setItemAsync: jest.fn(async (key: string, value: string) => {
    mockKeychain.set(key, value)
  }),
  deleteItemAsync: jest.fn(async (key: string) => {
    mockKeychain.delete(key)
  }),
}))

beforeEach(() => {
  mockKeychain = new Map()
})

it("remembers a key until it's cleared", async () => {
  expect(await apiKeyStorage.load()).toBeNull()
  await apiKeyStorage.save(API_KEY)
  expect(await apiKeyStorage.load()).toBe(API_KEY)
  await apiKeyStorage.clear()
  expect(await apiKeyStorage.load()).toBeNull()
})

it("trims a pasted key", async () => {
  await apiKeyStorage.save(`  ${API_KEY}\n`)
  expect(await apiKeyStorage.load()).toBe(API_KEY)
})

it.each(["", "   "])("clears the key when it is saved as %p", async blank => {
  await apiKeyStorage.save(API_KEY)
  await apiKeyStorage.save(blank)
  expect(mockKeychain.size).toBe(0)
})

it("has no key if the keychain can't be read", async () => {
  await apiKeyStorage.save(API_KEY)
  jest.mocked(SecureStore.getItemAsync).mockRejectedValueOnce(new Error("no"))
  expect(await apiKeyStorage.load()).toBeNull()
})

it("fails if the key can't be saved or cleared", async () => {
  jest.mocked(SecureStore.setItemAsync).mockRejectedValueOnce(new Error("no"))
  await expect(apiKeyStorage.save(API_KEY)).rejects.toThrow()
  jest
    .mocked(SecureStore.deleteItemAsync)
    .mockRejectedValueOnce(new Error("no"))
  await expect(apiKeyStorage.clear()).rejects.toThrow()
})
