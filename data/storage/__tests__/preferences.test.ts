import AsyncStorage from "@react-native-async-storage/async-storage"
import { THEME_PREFERENCES } from "@/lib/theme"
import { themeStorage } from "../preferences"

beforeEach(() => AsyncStorage.clear())

it.each(THEME_PREFERENCES)("remembers %s", async preference => {
  await themeStorage.save(preference)
  expect(await themeStorage.load()).toBe(preference)
})

it.each([null, "", "solarized"])(
  "is automatic when %p is stored",
  async stored => {
    if (stored !== null) await AsyncStorage.setItem("theme.v1", stored)
    expect(await themeStorage.load()).toBe("automatic")
  },
)

it("is automatic when it can't be read", async () => {
  jest.mocked(AsyncStorage.getItem).mockRejectedValueOnce(new Error("disk"))
  expect(await themeStorage.load()).toBe("automatic")
})
