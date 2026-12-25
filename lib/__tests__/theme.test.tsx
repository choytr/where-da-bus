import type { ReactNode } from "react"
import { useColorScheme } from "react-native"
import { act, renderHook } from "@testing-library/react-native"
import { DARK, LIGHT } from "@/lib/palette"
import { ThemeProvider, useTheme, type ThemePreference } from "@/lib/theme"
import { memoryThemeStorage } from "@/testing/theme"

jest.mock("react-native/Libraries/Utilities/useColorScheme", () => ({
  default: jest.fn(),
}))

async function setup(phone: "light" | "dark", storage = memoryThemeStorage()) {
  jest.mocked(useColorScheme).mockReturnValue(phone)
  const { result } = await renderHook(() => useTheme(), {
    wrapper: ({ children }: { children: ReactNode }) => (
      <ThemeProvider storage={storage}>{children}</ThemeProvider>
    ),
  })
  return {
    theme: () => result.current,
    choose: (preference: ThemePreference) =>
      act(async () => result.current.setPreference(preference)),
  }
}

it.each([
  ["light", LIGHT],
  ["dark", DARK],
] as const)("follows a %s phone", async (phone, palette) => {
  const { theme } = await setup(phone)
  expect(theme()).toMatchObject({ preference: "automatic", scheme: phone })
  expect(theme().palette).toBe(palette)
})

it.each([
  ["light", "dark"],
  ["dark", "light"],
] as const)("on a %s phone can be %s", async (phone, preference) => {
  const storage = memoryThemeStorage()
  const { theme, choose } = await setup(phone, storage)
  await choose(preference)
  expect(theme().scheme).toBe(preference)
  expect(storage.stored()).toBe(preference)
})

it("remembers what was chosen before", async () => {
  const { theme } = await setup("light", memoryThemeStorage("dark"))
  expect(theme()).toMatchObject({ preference: "dark", scheme: "dark" })
})

it("works without storage, until the app is closed", async () => {
  const storage = memoryThemeStorage()
  storage.load.mockRejectedValue(new Error("disk"))
  storage.save.mockRejectedValue(new Error("disk"))
  const { theme, choose } = await setup("light", storage)
  expect(theme().scheme).toBe("light")
  await choose("dark")
  expect(theme().scheme).toBe("dark")
})

it("throws outside its provider, instead of looking fine in a test", async () => {
  jest.spyOn(console, "error").mockImplementation(() => {})
  await expect(renderHook(() => useTheme())).rejects.toThrow(/ThemeProvider/)
})
