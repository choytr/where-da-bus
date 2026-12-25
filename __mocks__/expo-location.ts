export const getForegroundPermissionsAsync = jest.fn()
export const requestForegroundPermissionsAsync = jest.fn()
export const getCurrentPositionAsync = jest.fn()
export const geocodeAsync = jest.fn()
export const reverseGeocodeAsync = jest.fn()

export const Accuracy = { Balanced: 3 }
export const PermissionStatus = {
  GRANTED: "granted",
  DENIED: "denied",
  UNDETERMINED: "undetermined",
}
