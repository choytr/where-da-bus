import { Text } from "react-native"
import { fireEvent, screen } from "@testing-library/react-native"
import { TheBusProvider } from "@/data/thebus"
import { KeyGate } from "@/features/apiKey/KeyGate"
import { ATTRIBUTION } from "@/lib/legal"
import { API_KEY, memoryKeyStorage } from "@/testing/keyStorage"
import { renderScreen } from "@/testing/screen"

const show = (storage = memoryKeyStorage(null)) =>
  renderScreen(
    <TheBusProvider storage={storage}>
      <KeyGate>
        <Text>the app</Text>
      </KeyGate>
    </TheBusProvider>,
  )

const field = () => screen.getByLabelText("API key")
const submit = async (key: string) => {
  await fireEvent.changeText(field(), key)
  await fireEvent.press(screen.getByText("Continue"))
}

it("shows the app if there is a key", async () => {
  await show(memoryKeyStorage())
  screen.getByText("the app")
})

it("asks for a key if there is none, and says where to get one", async () => {
  await show()
  field()
  screen.getByText("https://api.thebus.org/NewAccount/")
  screen.getByText(/stored on this device/)
  expect(screen.queryByText("the app")).toBeNull()
})

it("shows neither until it knows", async () => {
  const storage = memoryKeyStorage()
  storage.load.mockReturnValue(new Promise(() => {}))
  await show(storage)
  expect(screen.toJSON()).toMatchObject({ children: [] })
})

it("saves the key without the spaces around it", async () => {
  const storage = memoryKeyStorage(null)
  await show(storage)
  await submit(`  ${API_KEY}\n`)
  expect(storage.stored()).toBe(API_KEY)
  screen.getByText("the app")
})

it("doesn't accept only spaces", async () => {
  const storage = memoryKeyStorage(null)
  await show(storage)
  await submit("   ")
  expect(storage.save).not.toHaveBeenCalled()
})

it("says so if the key can't be saved", async () => {
  const storage = memoryKeyStorage(null)
  storage.save.mockRejectedValue(new Error("keychain unavailable"))
  await show(storage)
  await submit(API_KEY)
  screen.getByText(/could not be saved/)
  expect(screen.queryByText("the app")).toBeNull()
})

it("hides the key until asked to show it", async () => {
  await show()
  expect(field()).toHaveProp("secureTextEntry", true)
  await fireEvent.press(screen.getByLabelText("Show key"))
  expect(field()).toHaveProp("secureTextEntry", false)
  await fireEvent.press(screen.getByLabelText("Hide key"))
  expect(field()).toHaveProp("secureTextEntry", true)
})

it("has no attribution, because it shows no data", async () => {
  await show()
  expect(screen.queryByText(ATTRIBUTION)).toBeNull()
})
