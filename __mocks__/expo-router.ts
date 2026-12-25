import { useEffect } from "react"

export const router = {
  push: jest.fn(),
  navigate: jest.fn(),
  canDismiss: jest.fn(() => false),
  dismissAll: jest.fn(),
}

export const useFocusEffect = useEffect
