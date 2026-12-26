import { act } from "@testing-library/react-native"
import { AppState, type AppStateStatus } from "react-native"

/** Lets a test move the app to the background and back. */
export function mockAppState() {
  const listeners = new Set<(status: AppStateStatus) => void>()
  jest.spyOn(AppState, "addEventListener").mockImplementation((_, listener) => {
    listeners.add(listener)
    return { remove: () => listeners.delete(listener) }
  })
  return (status: AppStateStatus) =>
    act(async () => {
      for (const listener of listeners) listener(status)
    })
}
